-- Los-editors: le ricette di uno stile (05/12/2026, Wesley: «le capacità dell'analista a fare ingegneria inversa, così da
-- copiare esattamente lo stile»). Al posto di «da costruire / al posto di», l'analista scrive per ogni pezzo del riferimento
-- che il motore non ha la scheda tecnica per costruirlo (cos'è, misure, tempi, libreria). La CLI `los costruisci <stile>` le
-- mostra al Claude Code del computer, che costruisce il pezzo nel motore; `los costruito <stile> <id>` la segna fatta.
-- Forma: [{ id, cosa, perche, come, libreria, al_posto, priorita, stato: da_fare|fatta, fatta_il }].
alter table public.los_stili add column if not exists ricette jsonb;
