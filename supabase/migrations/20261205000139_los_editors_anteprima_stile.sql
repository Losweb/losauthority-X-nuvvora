-- Los-editors: anteprima leggera dello stile (05/12/2026, Wesley: «il video in anteprima… magari solo video senza audio
-- e nemmeno tutto il video, ma per far capire lo stile. così riduciamo il peso»).
-- Percorso nel bucket `los-editors` di un video corto e muto (~15 s, 540p) che la scheda fa partire da solo in loop.
-- `video` resta il video d'esempio intero con l'audio (si guarda con i controlli quando non c'è l'anteprima).
alter table public.los_stili add column if not exists anteprima text;
comment on column public.los_stili.anteprima is 'Percorso nel bucket los-editors di un video corto e muto che mostra lo stile (parte da solo, in loop)';
