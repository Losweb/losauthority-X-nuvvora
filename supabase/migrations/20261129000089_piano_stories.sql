-- ============================================================================
-- 20261129000089 · Piano Stories
--
-- Richiesta di Wesley del 29/11/2026: nell'area cliente una pagina «Piano Stories»
-- che fa vedere una settimana di storie Instagram disegnata storia per storia
-- (cosa si riprende, il testo sullo schermo, cosa si dice, il segnale che manda,
-- la conversazione privata del dopo). La scrive Aura in un colpo partendo da
-- avatar, offerta e posizionamento (Edge Function aura-stories, service role).
-- Una riga per piano (una settimana): la pagina mostra l'ultimo, i precedenti
-- restano (la funzione tiene gli ultimi 12 per cliente).
-- `contenuto` è un documento JSON (come posizionamento.contenuto): la forma è in
-- supabase/functions/_shared/stories/forma.ts.
-- ============================================================================

create table public.piano_stories (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  contenuto   jsonb not null default '{}' check (jsonb_typeof(contenuto) = 'object' and octet_length(contenuto::text) <= 80000),
  -- in_corso mentre Aura scrive; pronto quando c'è; errore se la scrittura è fallita
  stato       text not null default 'in_corso' check (stato in ('in_corso', 'pronto', 'errore')),
  errore      text check (errore is null or length(errore) <= 300),
  -- cosa ha detto il cliente della settimana quando ha chiesto il piano (facoltativo)
  richiesta   text check (richiesta is null or length(richiesta) <= 1500),
  modello     text check (modello is null or length(modello) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.piano_stories is 'Piano Stories del cliente (29/11/2026): una settimana di storie Instagram scritta da Aura, una riga per piano. contenuto = promessa, regalo, giorni con le storie una per una e la conversazione del dopo. Scrive solo aura-stories.';

create index piano_stories_cliente_idx on public.piano_stories (cliente_id, created_at desc);

create trigger set_updated_at before update on public.piano_stories
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.piano_stories enable row level security;
create policy "piano_stories: lettura propria o team" on public.piano_stories for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "piano_stories: elimina propria o team" on public.piano_stories for delete to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
revoke all on public.piano_stories from anon;
