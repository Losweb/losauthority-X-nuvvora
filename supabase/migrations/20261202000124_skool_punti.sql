-- ============================================================================
-- 20261202000124 · Punti e livello Skool del cliente, con i premi dei livelli 5-6-7
--
-- Wesley, 02/12/2026: «sul profilo di ogni utente nella dashboard può vedere il proprio punteggio e una barra
-- di quanto gli manca ai premi che ci sono a livello 5-6-7»; il legame col cliente «tramite nome o tramite
-- mail». Ogni mattina la Edge Function `skool-punti` legge con l'attore di Apify (`memo23/skool-members-scraper`,
-- gli stessi cookie delle novità) la lista membri della community: per ognuno Skool dà punti, livello e le
-- soglie del livello (`spData`: pts, lv, pcl, pnl) e, all'admin, l'email con cui è entrato. La funzione abbina
-- il membro al cliente del gestionale per email e, se non c'è, per nome e cognome (solo se l'abbinamento è
-- unico). Un abbinamento fatto a mano (`abbinato_con = 'manuale'`) la lettura non lo tocca.
--
--   * `skool_punti`: una riga per membro. Il cliente legge solo la sua, il team tutte; scrive la funzione.
--   * `skool_premi`: il premio di ogni livello (5, 6, 7), scritto dal team; lo leggono clienti e team.
-- ============================================================================

create table public.skool_punti (
  skool_user_id    text primary key check (skool_user_id ~ '^[0-9a-f]{32}$'),
  cliente_id       uuid references public.clienti (id) on delete set null,
  abbinato_con     text check (abbinato_con in ('email', 'nome', 'manuale')),
  nome             text not null check (char_length(nome) between 1 and 160),
  slug             text check (char_length(slug) <= 120),
  email            text check (char_length(email) <= 254),
  punti            integer not null check (punti >= 0),
  livello          smallint not null check (livello between 1 and 9),
  punti_livello    integer check (punti_livello >= 0),
  punti_prossimo   integer check (punti_prossimo >= 0),
  letto_il         timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check ((cliente_id is null) = (abbinato_con is null))
);
comment on table public.skool_punti is 'Punti e livello Skool di ogni membro della community (letti ogni mattina da skool-punti), abbinati al cliente per email o per nome. Il cliente legge solo la sua riga.';
comment on column public.skool_punti.punti_livello is 'Punti con cui si entra nel livello attuale (spData.pcl).';
comment on column public.skool_punti.punti_prossimo is 'Punti che servono per il livello successivo (spData.pnl); null al livello 9.';
create unique index skool_punti_cliente on public.skool_punti (cliente_id) where cliente_id is not null;
create trigger set_updated_at before update on public.skool_punti
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.skool_punti enable row level security;
create policy "skool punti: il cliente la sua, il team tutte" on public.skool_punti for select to authenticated
  using ((select private.es_team()) or cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.skool_punti as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

create table public.skool_premi (
  livello     smallint primary key check (livello between 2 and 9),
  titolo      text check (char_length(titolo) <= 80),
  soglia      integer not null check (soglia > 0),
  premio      text check (char_length(premio) <= 300),
  updated_at  timestamptz not null default now()
);
comment on table public.skool_premi is 'Il premio che si sblocca a ogni livello Skool (oggi 5, 6 e 7): lo scrive il team, lo vede il cliente nella dashboard.';
comment on column public.skool_premi.titolo is 'Il nome del livello nella community (es. «🔥Pro Player»).';
comment on column public.skool_premi.soglia is 'Punti che servono per arrivare al livello (soglie standard di Skool).';
create trigger set_updated_at before update on public.skool_premi
  for each row execute procedure extensions.moddatetime (updated_at);
-- Nomi dei livelli letti dalla community il 02/12/2026; soglie standard di Skool (confermate dai membri: liv. 3 da 20, liv. 4 da 65).
insert into public.skool_premi (livello, titolo, soglia) values
  (5, '🔥Pro Player', 155), (6, '🧙‍♂️Mago', 515), (7, '🧠Stratega', 2015);

alter table public.skool_premi enable row level security;
create policy "skool premi: clienti e team leggono" on public.skool_premi for select to authenticated
  using ((select private.es_team()) or exists (select 1 from public.clienti c where c.id = (select auth.uid())));
create policy "skool premi: il team cambia" on public.skool_premi for update to authenticated
  using ((select private.es_team())) with check ((select private.es_team()));
create policy "app collegate: niente" on public.skool_premi as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- Ogni mattina dalle 07:00 alle 07:50 (ora italiana in inverno), ogni 10 minuti: il primo giro avvia la lettura
-- dei membri (l'attore impiega ~4 minuti), uno dei successivi la salva; gli altri non fanno niente.
select cron.schedule('skool-punti', '*/10 6 * * *', $$select private.chiama_edge_function('skool-punti')$$);
