-- ============================================================================
-- 20261205000142 · Los-editors: la revisione del video e «I miei video»
--
-- Wesley, 05/12/2026: «l'obiettivo è creare un artefatto per vedere il video e poter cambiare da lì l'editing o lo
-- stile, così da personalizzare e migliorare le proprie logiche dello stile, che si salveranno solo sul mio sito»;
-- sceglie la pagina sul PC del cliente (`los revisione`): il video resta sul computer finché il cliente non è
-- soddisfatto; poi «caricalo nel mio store» = «I miei video» nella pagina Los-editors; «noi prendiamo i cambi e salviamo
-- le logiche apprese per il suo stile così diventa migliore al prossimo editing».
--
--   los_piani.imparato_il   un ritocco (riga con ingresso.tipo = 'ritocco') già trasformato in regole dello stile
--   los_video               i video finiti caricati dalla CLI (`video/<cliente>/<id>.mp4` nel bucket los-editors)
--   los_uso                 nuove voci ritocco, impara, video
--   storage los-editors     ognuno legge solo gli esempi di Wesley (stili/) e le SUE cartelle (analisi/, video/)
-- ============================================================================

alter table public.los_piani add column imparato_il timestamptz;
comment on column public.los_piani.imparato_il is
  'Per i ritocchi (ingresso.tipo = ritocco): quando il cambio è diventato una regola dello stile del cliente.';

-- ---------------------------------------------------------------------------- i miei video
create table public.los_video (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  stile       text not null check (stile ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  progetto    text not null check (progetto ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(progetto) <= 120),
  titolo      text not null check (char_length(btrim(titolo)) between 1 and 120),
  durata      numeric(6,2) check (durata > 0 and durata <= 600),
  dimensione  bigint check (dimensione > 0 and dimensione <= 83886080),
  percorso    text not null check (percorso ~ '^video/[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4$'),
  copertina   text check (copertina ~ '^video/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  stato       text not null default 'caricamento' check (stato in ('caricamento', 'pronto')),
  ritocchi    integer not null default 0 check (ritocchi between 0 and 500),
  regole      integer not null default 0 check (regole between 0 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.los_video is
  'Los-editors: i video finiti che il cliente carica dalla revisione sul suo PC (los revisione → «Carica nei miei video»). Scrive solo la funzione los-editors; il cliente legge i suoi.';
create index los_video_cliente_idx on public.los_video (cliente_id, created_at desc);
alter table public.los_video enable row level security;
create trigger set_updated_at before update on public.los_video
  for each row execute procedure extensions.moddatetime(updated_at);

create policy "los_video: il cliente legge i suoi" on public.los_video for select to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.los_video as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------- registro
alter table public.los_uso drop constraint los_uso_azione_check;
alter table public.los_uso add constraint los_uso_azione_check
  check (azione in ('inizia', 'mestiere', 'documenti', 'pubblica', 'piano', 'controlla', 'analisi', 'ritocco', 'impara', 'video'));

-- ---------------------------------------------------------------------------- storage
-- Prima chi aveva Los-editors leggeva tutto il bucket: con i video dei clienti ognuno legge solo gli esempi degli stili
-- di Wesley e le sue cartelle (le copertine dei suoi stili sono in analisi/<cliente>/…).
drop policy "storage los-editors: legge chi ha Los-editors" on storage.objects;
create policy "storage los-editors: legge chi ha Los-editors" on storage.objects for select to authenticated
  using (
    bucket_id = 'los-editors'
    and (select private.los_editors_aperto((select auth.uid())))
    and (
      name like 'stili/%'
      or name like 'analisi/' || (select auth.uid())::text || '/%'
      or name like 'video/' || (select auth.uid())::text || '/%'
    )
  );
