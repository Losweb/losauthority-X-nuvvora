-- ============================================================================
-- 20261129000093 · Storie per oggi: le idee
--
-- Regola di Wesley del 29/11/2026 per la chat «Oggi»: se il cliente dice cosa fa
-- o cosa vuole trasmettere, Aura scrive il set; se non ha idee, Aura propone 3
-- strade (varianti sul calendario delle stories, o 3 idee dalle sue informazioni
-- se il calendario è vuoto) e il cliente ne sceglie una.
-- `idee` = l'elenco proposto, [{titolo, perche, scena}]. Lo scrive solo la
-- funzione aura-stories (il trigger storie_oggi_solo_calendario già blocca il
-- browser su tutto tranne calendario_id).
-- ============================================================================

alter table public.storie_oggi
  add column idee jsonb check (idee is null or (jsonb_typeof(idee) = 'array' and jsonb_array_length(idee) <= 3 and octet_length(idee::text) <= 4000));
