-- ============================================================================
-- 20261204000136 · Los-editors: crediti e immagini generate (KIE)
--
-- Wesley, 04/12/2026: «possiamo aggiungere kie per vendere con crediti. per fare le immagini green screen se servono
-- per lo stile». Lo stile può chiedere immagini generate (oggetti su green screen, poi ritagliati sul computer):
-- le genera il sito con la chiave KIE di Wesley e il cliente le paga in crediti.
--
--   los_crediti      registro dei movimenti (solo aggiunta): + ricarica / regalo, − immagine generata, + rimborso se
--                    KIE fallisce. Il saldo è la somma. Lo legge il cliente (i suoi), lo scrive solo il service role.
--   los_generazioni  una riga per immagine chiesta (task KIE, stato, link), solo service role.
--   private.los_scala_crediti(cliente, n, motivo, rif)  toglie n crediti SOLO se bastano (un cliente alla volta).
-- Prezzo e acquisto dei crediti: da decidere (Wesley). Oggi 1 immagine = 1 credito; Wesley ME parte con 50.
-- ============================================================================

create table public.los_crediti (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  delta       integer not null check (delta <> 0 and delta between -1000 and 100000),
  motivo      text not null check (motivo in ('regalo', 'ricarica', 'immagine', 'rimborso')),
  rif         text check (char_length(rif) <= 200),
  created_at  timestamptz not null default now()
);
create index los_crediti_cliente_idx on public.los_crediti (cliente_id, created_at desc);
alter table public.los_crediti enable row level security;
create policy "los_crediti: legge i suoi" on public.los_crediti for select to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.los_crediti as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

create table public.los_generazioni (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  progetto    text check (char_length(progetto) <= 120),
  prompt      text not null check (char_length(prompt) between 3 and 2000),
  verde       boolean not null default true,
  formato     text not null default '1:1' check (formato in ('1:1', '9:16', '16:9', '4:5', '3:4')),
  task_id     text check (char_length(task_id) <= 200),
  stato       text not null default 'in_corso' check (stato in ('in_corso', 'pronto', 'errore')),
  url         text check (char_length(url) <= 2000),
  crediti     integer not null default 1,
  errore      text check (char_length(errore) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index los_generazioni_cliente_idx on public.los_generazioni (cliente_id, created_at desc);
alter table public.los_generazioni enable row level security;
create trigger los_generazioni_updated_at before update on public.los_generazioni
  for each row execute procedure extensions.moddatetime(updated_at);

create function private.los_saldo_crediti(p_cliente uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(delta), 0)::integer from public.los_crediti where cliente_id = p_cliente
$$;

create function private.los_scala_crediti(p_cliente uuid, p_n integer, p_motivo text, p_rif text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_n <= 0 then raise exception 'n deve essere positivo'; end if;
  -- un cliente alla volta: due richieste insieme non possono spendere lo stesso credito
  perform pg_advisory_xact_lock(hashtextextended('los_crediti:' || p_cliente::text, 0));
  if private.los_saldo_crediti(p_cliente) < p_n then return false; end if;
  insert into public.los_crediti (cliente_id, delta, motivo, rif) values (p_cliente, -p_n, p_motivo, p_rif);
  return true;
end
$$;
revoke all on function private.los_saldo_crediti(uuid) from public, anon, authenticated;
revoke all on function private.los_scala_crediti(uuid, integer, text, text) from public, anon, authenticated;

-- la funzione los-editors (service role) chiama queste due dal client JS: servono nello schema public
create function public.los_saldo_crediti(p_cliente uuid) returns integer
language sql stable security definer set search_path = '' as $$ select private.los_saldo_crediti(p_cliente) $$;
create function public.los_scala_crediti(p_cliente uuid, p_n integer, p_motivo text, p_rif text) returns boolean
language sql security definer set search_path = '' as $$ select private.los_scala_crediti(p_cliente, p_n, p_motivo, p_rif) $$;
revoke all on function public.los_saldo_crediti(uuid) from public, anon, authenticated;
revoke all on function public.los_scala_crediti(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.los_saldo_crediti(uuid) to service_role;
grant execute on function public.los_scala_crediti(uuid, integer, text, text) to service_role;

-- 50 crediti di prova all'account personale (Wesley ME)
insert into public.los_crediti (cliente_id, delta, motivo, rif)
select id, 50, 'regalo', 'beta Los-editors, 04/12/2026' from public.clienti where account_personale;
