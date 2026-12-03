-- ============================================================================
-- 20261203000130 · Los-editors: controllo d'accesso per la funzione
--
-- Lo schema `private` non è esposto dall'API: la funzione `los-editors` (service role) chiede con questa RPC se
-- il token che ha ricevuto può usare Los-editors: app OAuth ammessa (`private.los_editors_app`) E cliente aperto
-- (`private.los_editors_aperto`, oggi solo «Wesley ME»). Solo service role: nessun utente la chiama.
-- ============================================================================

create function public.los_editors_accesso(p_cliente uuid, p_client_id text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.los_editors_app_ammessa(p_client_id) and private.los_editors_aperto(p_cliente)
$$;
revoke all on function public.los_editors_accesso(uuid, text) from public, anon, authenticated;
grant execute on function public.los_editors_accesso(uuid, text) to service_role;
