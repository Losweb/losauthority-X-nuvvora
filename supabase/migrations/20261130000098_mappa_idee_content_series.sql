-- ============================================================================
-- 20261130000098 · Mappa di idee e Content Series
--
-- Richiesta di Wesley del 30/11/2026: la sezione «Idee» dell'area cliente ha tre
-- livelli (Idea Script = Crea idee di prima, Content Series, Mappa di idee).
-- Le due nuove le scrive Aura partendo da onboarding, avatar, offerta e
-- posizionamento: la mappa con il metodo della skill LosMappa di Wesley, le serie
-- con il metodo della skill LosContentSeries (Edge Functions aura-mappa e
-- aura-serie, service role). Una riga per mappa / per gruppo di serie: la pagina
-- mostra l'ultima, le precedenti restano (le funzioni tengono le ultime 8).
-- `contenuto` è un documento JSON (come piano_stories.contenuto): la forma è in
-- supabase/functions/_shared/mappa/forma.ts e _shared/serie/forma.ts.
-- ============================================================================

create table public.mappa_idee (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  contenuto   jsonb not null default '{}' check (jsonb_typeof(contenuto) = 'object' and octet_length(contenuto::text) <= 60000),
  -- in_corso mentre Aura scrive; pronto quando c'è; errore se la scrittura è fallita
  stato       text not null default 'in_corso' check (stato in ('in_corso', 'pronto', 'errore')),
  errore      text check (errore is null or length(errore) <= 300),
  -- cosa ha chiesto il cliente (facoltativo): «concentrati sui trattamenti viso», «cambia il pilastro 2»…
  richiesta   text check (richiesta is null or length(richiesta) <= 1500),
  modello     text check (modello is null or length(modello) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.mappa_idee is 'Mappa di idee del cliente (30/11/2026): centro, pilastri, parole chiave con i sinonimi, problemi e soluzioni, nicchia allargata, prima/durante/dopo, focus e linee rosse. Metodo della skill LosMappa. Scrive solo aura-mappa.';

create index mappa_idee_cliente_idx on public.mappa_idee (cliente_id, created_at desc);
create trigger set_updated_at before update on public.mappa_idee
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.mappa_idee enable row level security;
create policy "mappa_idee: lettura propria o team" on public.mappa_idee for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "mappa_idee: elimina propria o team" on public.mappa_idee for delete to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
revoke all on public.mappa_idee from anon;


create table public.content_series (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  contenuto   jsonb not null default '{}' check (jsonb_typeof(contenuto) = 'object' and octet_length(contenuto::text) <= 120000),
  stato       text not null default 'in_corso' check (stato in ('in_corso', 'pronto', 'errore')),
  errore      text check (errore is null or length(errore) <= 300),
  richiesta   text check (richiesta is null or length(richiesta) <= 1500),
  modello     text check (modello is null or length(modello) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.content_series is 'Content Series del cliente (30/11/2026): un gruppo di 4-6 serie per il suo avatar (lavoro valore/connessione/vendita, punto del ponte, gioco), il piano del primo mese e, serie per serie, la scheda completa. Metodo della skill LosContentSeries. Scrive solo aura-serie.';

create index content_series_cliente_idx on public.content_series (cliente_id, created_at desc);
create trigger set_updated_at before update on public.content_series
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.content_series enable row level security;
create policy "content_series: lettura propria o team" on public.content_series for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "content_series: elimina propria o team" on public.content_series for delete to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
revoke all on public.content_series from anon;
