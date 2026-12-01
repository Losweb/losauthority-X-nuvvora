-- ============================================================================
-- 20261130000102 · Le app collegate (Claude via MCP) vedono solo Workflow e storie
--
-- Richiesta di Wesley del 30/11/2026: «è importante che Claude possa vedere e gestire
-- solo le cose del calendario, i permessi dati, ma che non possa prendere dati del sito
-- o di altri clienti».
--
-- Il server MCP (worker/mcp) usa il token OAuth del cliente così com'è. Quel token, come
-- dice Supabase, ha gli stessi permessi di una sessione normale: chi lo avesse in mano
-- potrebbe chiamare l'API e leggere tutto ciò che il cliente vede nell'app (onboarding,
-- avatar, offerta, CRM…). Qui lo si limita nel database.
--
-- Come si riconosce: i token emessi dal server OAuth di Supabase hanno il claim
-- `client_id` (l'app registrata); le sessioni del sito no (verificato il 30/11/2026).
--
-- Tre chiusure:
--   1. Policy RESTRICTIVE su ogni tabella di `public` tranne le quattro del Workflow e
--      delle storie (`contenuti`, `tipologie_contenuto`, `piano_stories`,
--      `storie_calendario`) e `user_roles` (serve al server per sapere chi è collegato).
--      Vale anche per le tabelle agganciate con `select=*,clienti(*)`.
--   2. Sulle quattro tabelle del Workflow le app non cancellano (il server MCP non cancella).
--      Su `user_roles` leggono solo la propria riga e i clienti (per `elenca_clienti` del team)
--      e non scrivono.
--   3. `pgrst.db_pre_request`: per le app, l'API risponde solo su quelle cinque tabelle;
--      tutte le funzioni `/rpc/…` (anche le SECURITY DEFINER, che saltano la RLS) e ogni
--      tabella che nascerà dopo sono chiuse per default.
--   4. Storage: nessun file per le app.
-- Le Edge Function rifiutano gli stessi token in `_shared/supabase.ts` (`chiamante`).
--
-- TABELLA NUOVA: dall'API le app già non la vedono (punto 3); per chiudere anche
-- l'aggancio da `contenuti` aggiungere la stessa policy (blocco «do» qui sotto).
-- ============================================================================

-- true se la richiesta arriva con il token di un'app collegata (OAuth), non dal sito.
create function private.da_app_esterna() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'client_id', '') <> ''
$$;
revoke all on function private.da_app_esterna() from public, anon;
grant execute on function private.da_app_esterna() to authenticated, service_role;

-- 1. Tutte le tabelle tranne quelle del Workflow, delle storie e user_roles.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname not in ('contenuti', 'tipologie_contenuto', 'piano_stories', 'storie_calendario', 'user_roles')
  loop
    execute format(
      'create policy "app collegate: niente" on public.%I as restrictive for all to authenticated
         using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()))',
      t.relname);
  end loop;
end $$;

-- 2. Workflow e storie: le app non cancellano.
do $$
declare t text;
begin
  foreach t in array array['contenuti', 'tipologie_contenuto', 'piano_stories', 'storie_calendario'] loop
    execute format(
      'create policy "app collegate: non cancellano" on public.%I as restrictive for delete to authenticated
         using (not (select private.da_app_esterna()))',
      t);
  end loop;
end $$;

-- user_roles: le app leggono la propria riga e i clienti; non scrivono.
create policy "app collegate: solo sé e clienti" on public.user_roles as restrictive for select to authenticated
  using (not (select private.da_app_esterna()) or id = (select auth.uid()) or rol = 'cliente');
create policy "app collegate: non inseriscono" on public.user_roles as restrictive for insert to authenticated
  with check (not (select private.da_app_esterna()));
create policy "app collegate: non modificano" on public.user_roles as restrictive for update to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
create policy "app collegate: non cancellano" on public.user_roles as restrictive for delete to authenticated
  using (not (select private.da_app_esterna()));

-- 3. Davanti all'API: per le app solo le cinque tabelle. Gira per ogni richiesta (anche anon),
-- quindi sta in uno schema che tutti possono usare, non legge `private` e non fallisce mai.
create schema if not exists controlli;
revoke all on schema controlli from public;
grant usage on schema controlli to anon, authenticated, service_role;

create function controlli.app_collegate() returns void
language plpgsql stable set search_path = '' as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  percorso text := coalesce(current_setting('request.path', true), '');
begin
  if coalesce(claims ->> 'client_id', '') = '' then return; end if;
  if percorso ~ '(^|/)(contenuti|tipologie_contenuto|piano_stories|storie_calendario|user_roles)/?$' then return; end if;
  raise sqlstate 'PT403' using
    message = 'Questa app può usare solo il Workflow e le storie.',
    hint = 'Le app collegate con «Collega Claude» non leggono altri dati.';
end;
$$;
revoke all on function controlli.app_collegate() from public;
grant execute on function controlli.app_collegate() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'controlli.app_collegate';
notify pgrst, 'reload config';

-- 4. Storage: nessun file.
create policy "app collegate: niente file" on storage.objects as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
