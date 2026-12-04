-- ============================================================================
-- 20261204000134 · Los-editors: stile da un video
--
-- Wesley, 04/12/2026: «vorrei installare anche la capacità di creare lo stile grazie a un video caricato, come già
-- facevamo con l'analista». Scelte: lo stile che ne esce = regole + aspetto sopra il motore retention (gli elementi
-- che ha già); il video lo guardano Gemini e Claude SUL SITO (il metodo dell'analista non esce).
-- Decisioni precedenti (04/12): lo stile del cliente è suo e resta fermo (non si aggiorna con quelli di Wesley),
-- ma è anche di Wesley (lo vede il service role); la logica generale resta comune.
--
--   los_stili     + cliente_id: null = stile di Wesley (vetrina per tutti), altrimenti lo stile di quel cliente
--                 + motore (oggi solo «retention»), documento (slug del metodo segreto dello stile), aspetto
--                 (colori, font, sottotitoli, titolo, barra: lo legge il motore), origine (da quale analisi)
--   los_analisi   una riga per video analizzato: misure del PC, risposta di Gemini, risultato. Solo service role.
--   bucket        accetta anche il video di riferimento (analisi/<cliente>/<id>/…): lo carica la CLI con un link
--                 firmato e la funzione lo cancella a lavoro finito.
-- ============================================================================

alter table public.los_stili
  add column cliente_id uuid references public.clienti (id) on delete cascade,
  add column motore     text not null default 'retention' check (motore in ('retention')),
  add column documento  text check (documento is null or char_length(documento) <= 80),
  add column aspetto    jsonb not null default '{}'::jsonb check (jsonb_typeof(aspetto) = 'object'),
  add column origine    jsonb check (origine is null or jsonb_typeof(origine) = 'object');
alter table public.los_stili drop constraint los_stili_slug_check;
alter table public.los_stili add constraint los_stili_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$');
create index los_stili_cliente_idx on public.los_stili (cliente_id) where cliente_id is not null;
comment on column public.los_stili.cliente_id is 'null = stile di Wesley (vetrina); altrimenti lo stile creato da quel cliente (da un video), visibile solo a lui e al service role.';

drop policy "los_stili: legge chi ha Los-editors" on public.los_stili;
create policy "los_stili: legge chi ha Los-editors" on public.los_stili for select to authenticated
  using (
    (select private.los_editors_aperto((select auth.uid())))
    and (cliente_id is null or cliente_id = (select auth.uid()))
  );

create table public.los_analisi (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  nome        text not null check (char_length(btrim(nome)) between 1 and 60),
  stato       text not null default 'caricamento'
              check (stato in ('caricamento', 'guarda', 'guardato', 'scrive', 'pronto', 'errore')),
  ingresso    jsonb not null check (jsonb_typeof(ingresso) = 'object'),
  video       text check (char_length(video) <= 300),
  gemini      text check (char_length(gemini) <= 120000),
  risultato   jsonb check (risultato is null or jsonb_typeof(risultato) = 'object'),
  stile_slug  text references public.los_stili (slug) on delete set null,
  errore      text check (char_length(errore) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.los_analisi is
  'Los-editors: le analisi di un video di riferimento per creare uno stile (stile da un video). Solo service role: la funzione los-editors.';
alter table public.los_analisi enable row level security;
create trigger los_analisi_updated_at before update on public.los_analisi
  for each row execute procedure extensions.moddatetime(updated_at);
create index los_analisi_cliente_idx on public.los_analisi (cliente_id, created_at desc);

-- Il limite giornaliero conta anche le analisi (Gemini + Claude costano).
alter table public.los_uso drop constraint los_uso_azione_check;
alter table public.los_uso add constraint los_uso_azione_check
  check (azione in ('inizia', 'mestiere', 'documenti', 'pubblica', 'piano', 'controlla', 'analisi'));
