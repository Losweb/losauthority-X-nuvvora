-- ============================================================================
-- 20261201000106 · Lead: lo staff non legge `valore` nemmeno dalla tabella
--
-- Audit di sicurezza del 01/12/2026. La vista `lead_team` (migrazione 65) mostra `valore`
-- solo ad admin e staff_fatture, ma la tabella `lead` resta leggibile da tutto il team
-- (policy «lead: team legge»): con una chiamata diretta all'API
-- (`/rest/v1/lead?select=valore`) lo staff vedeva gli importi.
-- Ora `authenticated` legge tutte le colonne di `lead` TRANNE `valore` (permessi per
-- colonna; inserire, modificare ed eliminare restano come prima, con il trigger
-- `lead_valore_solo_finance`). La vista prende `valore` da una funzione che lo dà solo a
-- finance. Il frontend legge `lead` direttamente solo in useDashboard (senza `valore`);
-- le Edge Functions usano il service role, che non cambia.
-- ============================================================================

revoke select on public.lead from authenticated;
grant select (id, nome, contatto, fonte, stage, note, prossima_azione, prossima_azione_il, cliente_id, created_at, updated_at)
  on public.lead to authenticated;

-- Il valore di un lead, solo per admin e staff_fatture (null per gli altri).
create function private.lead_valore(p_id uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select l.valore from public.lead l where l.id = p_id and (select private.es_finance())
$$;
revoke execute on function private.lead_valore(uuid) from public, anon;
grant execute on function private.lead_valore(uuid) to authenticated;

-- Stesse colonne e stesso ordine di prima; cambia solo da dove arriva `valore`.
drop view public.lead_team;
create view public.lead_team
with (security_invoker = true) as
select
  l.id,
  l.nome,
  l.contatto,
  l.fonte,
  l.stage,
  private.lead_valore(l.id)::numeric(12,2) as valore,
  l.note,
  l.prossima_azione,
  l.prossima_azione_il,
  l.cliente_id,
  l.created_at,
  l.updated_at
from public.lead l;

comment on view public.lead_team is
  'I lead come li legge il gestionale: `valore` è visibile solo ad admin e staff_fatture (null per lo staff), via private.lead_valore. Security invoker: vale la RLS di `lead`.';

revoke all on public.lead_team from anon, public;
grant select on public.lead_team to authenticated, service_role;
