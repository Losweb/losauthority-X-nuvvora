-- ============================================================================
-- 20261203000129 · Los-editors (beta, solo «Wesley ME»)
--
-- Wesley, 03/12/2026: «proviamo a fare una versione beta. su wesleycaicedo.com solo ad uso di wesley me. si chiamerà
-- Los-editors». È il cervello online di los-video: il PC (Claude Code + la CLI `los` del repository los-video) fa il
-- lavoro pesante in locale, il sito tiene il METODO (guide degli stili, regole creative) e lo applica con il «regista»
-- e il «revisore» dentro la Edge Function `los-editors`. Il metodo non esce mai dal server: torna solo il piano del
-- singolo lavoro (es. il JSON di un carosello) e l'elenco dei problemi trovati.
--
-- Accesso: SOLO con un token OAuth (claim `client_id`) di un'app registrata in `private.los_editors_app` E solo per
-- i clienti con `private.los_editors_aperto()` (oggi l'account personale, come il Laboratorio video). Il blocco delle
-- app collegate del 30/11 (`controlli.app_collegate()`, policy «app collegate: niente») resta com'è: la funzione usa
-- il service role, l'API REST resta chiusa ai token delle app.
--
--   los_documenti  il metodo e le istruzioni, a versioni (solo aggiunta). tipo `segreto` = lo legge solo il regista,
--                  `mestiere` = la funzione lo restituisce alla CLI. RLS SENZA policy: nessun token lo legge.
--   los_piani      ogni piano fatto dal regista (ingresso, piano, documenti usati). Il cliente legge i suoi.
--   los_uso        una riga per chiamata (limite al giorno, registro). Solo service role.
-- ============================================================================

-- App OAuth ammesse (client_id di Supabase Auth). Si aggiunge a mano dopo il primo `los login`.
create table private.los_editors_app (
  client_id   text primary key check (char_length(client_id) between 8 and 200),
  nome        text not null check (char_length(btrim(nome)) between 1 and 80),
  created_at  timestamptz not null default now()
);
revoke all on table private.los_editors_app from public, anon, authenticated;

-- UN SOLO INTERRUTTORE per chi può usare Los-editors (oggi: l'account personale «Wesley ME»).
create function private.los_editors_aperto(p_cliente uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clienti where id = p_cliente and account_personale)
$$;
revoke all on function private.los_editors_aperto(uuid) from public, anon, authenticated;
grant execute on function private.los_editors_aperto(uuid) to service_role;

create function private.los_editors_app_ammessa(p_client_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.los_editors_app where client_id = p_client_id)
$$;
revoke all on function private.los_editors_app_ammessa(text) from public, anon, authenticated;
grant execute on function private.los_editors_app_ammessa(text) to service_role;

-- ---------------------------------------------------------------------------- documenti del metodo
create table public.los_documenti (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$' and char_length(slug) <= 80),
  versione    integer not null check (versione >= 1),
  tipo        text not null check (tipo in ('segreto', 'mestiere')),
  titolo      text not null check (char_length(btrim(titolo)) between 1 and 160),
  testo       text not null check (char_length(testo) between 1 and 400000),
  creato_da   uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (slug, versione)
);
comment on table public.los_documenti is
  'Los-editors: il metodo di Wesley a versioni (solo aggiunta). tipo segreto = lo legge solo il regista dentro la funzione los-editors; mestiere = istruzioni operative per la CLI. RLS senza policy: solo service role.';
alter table public.los_documenti enable row level security;
create trigger set_updated_at before update on public.los_documenti
  for each row execute procedure extensions.moddatetime(updated_at);

-- ---------------------------------------------------------------------------- piani
create table public.los_piani (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  stile       text not null check (char_length(stile) between 1 and 60),
  progetto    text not null check (char_length(btrim(progetto)) between 1 and 120),
  ingresso    jsonb not null check (jsonb_typeof(ingresso) = 'object'),
  piano       jsonb check (piano is null or jsonb_typeof(piano) = 'object'),
  documenti   jsonb not null default '[]'::jsonb check (jsonb_typeof(documenti) = 'array'),
  stato       text not null default 'in_corso' check (stato in ('in_corso', 'pronto', 'errore')),
  errore      text check (char_length(errore) <= 500),
  modello     text check (char_length(modello) <= 80),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.los_piani is
  'Los-editors: i piani del regista (ingresso = testo e materiali mandati dalla CLI; piano = il risultato). Scrive solo la funzione los-editors; il cliente legge i suoi.';
create index los_piani_cliente_idx on public.los_piani (cliente_id, created_at desc);
alter table public.los_piani enable row level security;
create trigger set_updated_at before update on public.los_piani
  for each row execute procedure extensions.moddatetime(updated_at);

create policy "los_piani: il cliente legge i suoi" on public.los_piani for select to authenticated
  using (cliente_id = (select auth.uid()));
-- Come tutte le tabelle non del Workflow: i token delle app collegate non le toccano dall'API.
create policy "app collegate: niente" on public.los_piani as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------- uso
create table public.los_uso (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  azione      text not null check (azione in ('inizia', 'mestiere', 'documenti', 'pubblica', 'piano', 'controlla')),
  ok          boolean not null,
  dettaglio   text check (char_length(dettaglio) <= 300),
  created_at  timestamptz not null default now()
);
comment on table public.los_uso is 'Los-editors: una riga per chiamata alla funzione (limite giornaliero e registro). Solo service role.';
create index los_uso_cliente_idx on public.los_uso (cliente_id, azione, created_at desc);
alter table public.los_uso enable row level security;
