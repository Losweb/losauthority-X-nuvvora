-- ============================================================================
-- 20261201000108 · Onboarding: il cliente crea la propria scheda solo in bozza
--
-- Audit di sicurezza del 01/12/2026. Il trigger `onboarding_transizioni` (migrazione 29)
-- controlla solo gli UPDATE: con un INSERT diretto all'API il cliente poteva creare la
-- propria riga già `inviato`, saltando il giro con Aura, e con le colonne che scrive solo
-- Aura (parole, riepilogo, materiali_testo, …) inventate da lui. Il gestionale crea la riga
-- con il solo `id` (useScheda.ts) o con `benvenuto_il` (upsert del benvenuto): resta valido.
-- ============================================================================

alter policy "onboarding: cliente crea la propria" on public.data_onboarding
  with check (
    id = (select auth.uid())
    and stato = 'bozza'
    and inviato_il is null
    and parole is null
    and riepilogo is null
    and materiali_testo is null
    and lettura_errore is null
    and not chiarimenti_fatti
  );
