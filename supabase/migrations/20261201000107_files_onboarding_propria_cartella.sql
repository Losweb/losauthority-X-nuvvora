-- ============================================================================
-- 20261201000107 · Materiali dell'onboarding: il percorso deve stare nella cartella del cliente
--
-- Audit di sicurezza del 01/12/2026. `files_onboarding.storage_path` lo scrive il cliente e la
-- policy di insert (migrazione 29) controllava solo `onboarding_id`: una riga poteva puntare al
-- file di un altro cliente nel bucket `materiali`, e `onboarding-lettura` (service role) lo
-- avrebbe letto e messo nel `materiali_testo` del primo. Il gestionale carica sempre in
-- `{cliente}/{uuid}.{ext}` (useAllegati.ts): ora la policy lo pretende. La funzione salta anche
-- le righe già esistenti fuori cartella.
-- ============================================================================

alter policy "files onboarding: cliente aggiunge" on public.files_onboarding
  with check (
    (select private.onboarding_mio_in_stato(onboarding_id, array['bozza', 'chiarimenti']))
    and split_part(storage_path, '/', 1) = onboarding_id::text
    and storage_path !~ '\.\.'
  );
