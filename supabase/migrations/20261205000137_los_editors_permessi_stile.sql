-- Los-editors: cosa permette uno stile creato da un video (05/12/2026).
-- Wesley: «non ha niente a che vedere con lo stile che ho inserito». Lo stile «Motion Bianco e nero» viene da un video
-- senza clip e senza volto, ma il piano aveva 14 clip: la logica comune («azione → clip») vinceva sullo stile.
-- L'analista scrive qui i fondi e gli elementi che il riferimento ha davvero; il regista vede solo quelli e un piano
-- che ne usa altri viene rifiutato (supabase/functions/los-editors/retention.ts, validaPermessi / validaRetention).
-- Forma: { "fondi": ["pieno","sfondo"], "elementi": ["oggetto","parola","pillole","pillola"], "sottotitoli": false }.
-- NULL = nessun vincolo (stili di Wesley e stili creati prima di questa data).
alter table public.los_stili add column if not exists permessi jsonb;
