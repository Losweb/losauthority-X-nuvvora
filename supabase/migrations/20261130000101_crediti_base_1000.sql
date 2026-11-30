-- ============================================================================
-- 20261130000101 · Crediti di Aura: base 1000 al mese
--
-- Wesley, 30/11/2026: «1000 e pubblica» (base mensile dei clienti da 500 a 1000).
-- La base vive solo in private.aura_crediti_base() (migrazione 100): la usano
-- aura_crediti_stato (blocco delle Edge Function e barra del cliente),
-- aura_crediti_clienti e aura_crediti_mesi. Vale anche per lo storico dei mesi passati.
-- ============================================================================

create or replace function private.aura_crediti_base() returns integer
language sql immutable set search_path = '' as $$ select 1000 $$;
