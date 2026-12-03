-- ============================================================================
-- 20261203000131 · Los-editors: la sezione nell'area e l'app fissa della CLI
--
-- Wesley, 03/12/2026: «vorrei che chi fa login, nel suo profilo quindi già con password, possa connettersi quando
-- clicca nella sezione, la prima volta con le istruzioni per il suo Claude».
--
-- 1. UN'APP FISSA PER LA CLI `los`: client OAuth pubblico (PKCE, nessun segreto) registrato una volta con la
--    registrazione dinamica di Supabase Auth, nome «Los-editors», redirect http://127.0.0.1:53682/callback. Il suo
--    client_id è scritto nella CLI e nel frontend (non è un segreto: è come il client_id di `gh`). Così ogni computer
--    usa la stessa app e non serve più abilitarla a mano dopo il primo login.
-- 2. IL TOKEN DELLA CLI NON APRE NIENT'ALTRO: le app collegate del 30/11 possono usare il Workflow e le storie
--    dall'API; l'app Los-editors no, nemmeno quelli. Serve solo per la Edge Function `los-editors`, che controlla
--    da sé token, app e interruttore e lavora con il service role.
-- 3. `public.los_editors_aperto()`: il frontend chiede se la sezione è aperta per l'utente (come il Laboratorio video).
-- ============================================================================

insert into private.los_editors_app (client_id, nome)
values ('d6bd5455-a76e-4d18-add0-36e870ee768b', 'CLI los (app fissa)')
on conflict (client_id) do nothing;

create or replace function controlli.app_collegate() returns void
language plpgsql stable set search_path = '' as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  percorso text := coalesce(current_setting('request.path', true), '');
begin
  if coalesce(claims ->> 'client_id', '') = '' then return; end if;
  -- La CLI di Los-editors (migrazione 20261203000131) non usa l'API REST: solo la funzione `los-editors`.
  if claims ->> 'client_id' = 'd6bd5455-a76e-4d18-add0-36e870ee768b' then
    raise sqlstate 'PT403' using
      message = 'Los-editors non legge né modifica i dati dell''account.',
      hint = 'La CLI `los` parla solo con la funzione los-editors.';
  end if;
  if percorso ~ '(^|/)(contenuti|tipologie_contenuto|piano_stories|storie_calendario|user_roles)/?$' then return; end if;
  raise sqlstate 'PT403' using
    message = 'Questa app può usare solo il Workflow e le storie.',
    hint = 'Le app collegate con «Collega Claude» non leggono altri dati.';
end;
$$;

-- Per il frontend: un utente chiede solo per sé (come public.laboratorio_aperto: invoker, `private` non è esposto).
grant execute on function private.los_editors_aperto(uuid) to authenticated;
create function public.los_editors_aperto() returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.los_editors_aperto((select auth.uid()))
$$;
revoke all on function public.los_editors_aperto() from public, anon;
grant execute on function public.los_editors_aperto() to authenticated;
