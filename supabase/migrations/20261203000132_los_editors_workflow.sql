-- ============================================================================
-- 20261203000132 · Los-editors: la CLI usa anche il Workflow e le storie
--
-- Wesley, 03/12/2026: «voglio che il cli possa gestire a questo punto ciò che faceva anche l'MCP e mettiamolo esterno
-- al posto di Collega Claude». La CLI `los` chiama il server MCP del Workflow (`/mcp`, worker/mcp) con il suo token,
-- come fa Claude.ai: stessi strumenti, stesse regole, nessuna copia. Quindi il token dell'app fissa della CLI torna
-- come quello delle altre app collegate (migrazione 20261130000102): solo Workflow, storie e user_roles; tutto il
-- resto 403. Si toglie il blocco totale messo nella migrazione 20261203000131.
-- ============================================================================

create or replace function controlli.app_collegate() returns void
language plpgsql stable set search_path = '' as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  percorso text := coalesce(current_setting('request.path', true), '');
begin
  if coalesce(claims ->> 'client_id', '') = '' then return; end if;
  if percorso ~ '(^|/)(contenuti|tipologie_contenuto|piano_stories|storie_calendario|user_roles)/?$' then return; end if;
  raise sqlstate 'PT403' using
    message = 'Questa app può usare solo il Workflow e le storie.',
    hint = 'Le app collegate (Claude, la CLI di Los-editors) non leggono altri dati.';
end;
$$;
