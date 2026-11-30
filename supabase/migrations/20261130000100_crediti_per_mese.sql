-- ============================================================================
-- 20261130000100 · Crediti di Aura usati, mese per mese, nel gestionale
--
-- Richiesta di Wesley del 30/11/2026: «vorrei vedere nel gestionale sui clienti anche
-- i crediti che usano, così so ogni mese quanto hanno usato». Il consumo c'è già
-- (`aura_consumi`, migrazione 083): qui due letture solo per il team.
--   · `aura_crediti_clienti(p_mese)`: usati e limite di ogni cliente in un mese
--     (colonna «Crediti» della lista Clienti).
--   · `aura_crediti_mesi(p_user, p_mesi)`: gli ultimi N mesi di un cliente
--     (storico nella scheda → Impostazioni).
-- Stesse regole di `aura_crediti_stato`: mese in ora italiana, senza `~confronto`,
-- limite = base del mese + `aura_crediti_extra` di quel mese. La base sta ora in
-- `private.aura_crediti_base()` (una sola volta, la usa anche `aura_crediti_stato`).
-- ============================================================================

create function private.aura_crediti_base() returns integer
language sql immutable set search_path = '' as $$ select 500 $$;

-- Crediti usati da un utente tra due istanti (stesso calcolo di aura_crediti_stato).
create function private.aura_crediti_usati(p_user uuid, p_da timestamptz, p_a timestamptz) returns integer
language sql stable set search_path = '' as $$
  select coalesce(ceil(sum(private.aura_costo_centesimi(a.modello, a.input_tokens, a.cache_lettura_tokens, a.cache_scrittura_tokens, a.output_tokens))), 0)::integer
  from public.aura_consumi a
  where a.user_id = p_user
    and a.created_at >= p_da and a.created_at < p_a
    and a.funzione not like '%~confronto'
$$;

create or replace function public.aura_crediti_stato(p_user uuid default null)
returns table(limite integer, usati integer, residui integer, ricarica date, illimitato boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  u uuid := coalesce(p_user, auth.uid());
  m date := private.aura_mese_corrente();
begin
  if u is null then raise exception 'Non autorizzato'; end if;
  if coalesce(auth.role(), '') <> 'service_role' and u is distinct from auth.uid() and not private.es_team() then
    raise exception 'Non autorizzato';
  end if;
  return query
  with b as (
    select (private.aura_crediti_base() + coalesce((select sum(e.crediti) from public.aura_crediti_extra e where e.user_id = u and e.mese = m), 0))::integer as lim
  ), c as (
    select private.aura_crediti_usati(u, (m::timestamp at time zone 'Europe/Rome'), ((m + interval '1 month')::timestamp at time zone 'Europe/Rome')) as us
  )
  select b.lim, c.us, greatest(b.lim - c.us, 0), (m + interval '1 month')::date,
         exists (select 1 from public.user_roles r where r.id = u and r.rol in ('admin', 'staff', 'staff_fatture'))
           or exists (select 1 from public.clienti k where k.id = u and k.account_personale)
  from b, c;
end;
$$;

-- Ogni cliente in un mese (default: quello corrente). Solo team.
create function public.aura_crediti_clienti(p_mese date default null)
returns table(cliente_id uuid, limite integer, usati integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  m date := date_trunc('month', coalesce(p_mese, private.aura_mese_corrente()))::date;
  da timestamptz := m::timestamp at time zone 'Europe/Rome';
  a timestamptz := (m + interval '1 month')::timestamp at time zone 'Europe/Rome';
begin
  if not private.es_team() then raise exception 'Non autorizzato'; end if;
  return query
  with uso as (
    select c.user_id,
           coalesce(ceil(sum(private.aura_costo_centesimi(c.modello, c.input_tokens, c.cache_lettura_tokens, c.cache_scrittura_tokens, c.output_tokens))), 0)::integer as us
    from public.aura_consumi c
    where c.created_at >= da and c.created_at < a and c.funzione not like '%~confronto'
    group by c.user_id
  ), extra as (
    select e.user_id, sum(e.crediti)::integer as cr from public.aura_crediti_extra e where e.mese = m group by e.user_id
  )
  select k.id, (private.aura_crediti_base() + coalesce(x.cr, 0))::integer, coalesce(u.us, 0)
  from public.clienti k
  left join uso u on u.user_id = k.id
  left join extra x on x.user_id = k.id;
end;
$$;

-- Gli ultimi p_mesi mesi di un cliente (dal più recente), anche quelli a zero. Solo team.
create function public.aura_crediti_mesi(p_user uuid, p_mesi integer default 12)
returns table(mese date, limite integer, usati integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  m date := private.aura_mese_corrente();
begin
  if not private.es_team() then raise exception 'Non autorizzato'; end if;
  return query
  select g.mese::date,
         (private.aura_crediti_base() + coalesce((select sum(e.crediti) from public.aura_crediti_extra e where e.user_id = p_user and e.mese = g.mese::date), 0))::integer,
         private.aura_crediti_usati(p_user, (g.mese::timestamp at time zone 'Europe/Rome'), ((g.mese + interval '1 month')::timestamp at time zone 'Europe/Rome'))
  from generate_series(m - make_interval(months => least(greatest(p_mesi, 1), 36) - 1), m::timestamp, interval '1 month') as g(mese)
  order by g.mese desc;
end;
$$;

revoke all on function public.aura_crediti_clienti(date) from public, anon;
revoke all on function public.aura_crediti_mesi(uuid, integer) from public, anon;
grant execute on function public.aura_crediti_clienti(date) to authenticated;
grant execute on function public.aura_crediti_mesi(uuid, integer) to authenticated;
-- Indici già presenti dalla 083: aura_consumi_user_idx (user_id, created_at) e aura_consumi_created_idx.
