-- Los-editors: lo stile «Mondo 3D in miniatura» (Wesley, 06/12/2026: «crea lo stile con tutte queste nuove logiche,
-- con anteprima e tutto»). Motore nuovo `mondo3d` (src/mondo3d di los-video): un plastico 3D dove gli oggetti fanno la
-- frase; il regista sceglie inquadrature, oggetti e azioni da un catalogo (supabase/functions/los-editors/mondo3d.ts).

alter table public.los_stili drop constraint los_stili_motore_check;
alter table public.los_stili add constraint los_stili_motore_check check (motore = any (array['retention', 'mondo3d']));

insert into public.los_stili (slug, nome, descrizione, formato, durata, serve, richiesta, video, copertina, anteprima, stato, categoria, motore, ordine)
values (
  'mondo-3d',
  'Mondo 3D in miniatura',
  'Un plastico 3D che galleggia: una casetta a spaccato, il giardino e due omini in tuta. Ogni volta che la voce dice una cosa importante, un oggetto la fa in quel momento: i fornelli si smontano, il prezzo compare sul cartellino, il telefono si accende, il popup del profilo chiude con «Segui». La camera entra ed esce dalla casa e si capisce anche senza audio.',
  '9:16',
  '30–70 secondi',
  array['la voce montata (solo voce)', 'le parole con i tempi'],
  'Fammi questo video nello stile Mondo 3D in miniatura di Los-editors: ',
  'stili/mondo-3d/esempio.mp4',
  'stili/mondo-3d/copertina.jpg',
  'stili/mondo-3d/anteprima.mp4',
  'in_prova',
  'solo_voce',
  'mondo3d',
  2
)
on conflict do nothing;
