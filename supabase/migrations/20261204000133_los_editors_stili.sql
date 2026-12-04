-- ============================================================================
-- 20261204000133 · Los-editors: gli stili
--
-- Wesley, 04/12/2026: «per ora crea solo la pagina stili e metti lo stile retention». La sezione Los-editors mostra gli
-- stili che il proprio Claude può usare: nome, descrizione, cosa serve, un video d'esempio e la richiesta da copiare.
-- Qui c'è solo la VETRINA dello stile; il metodo (le regole) resta in `los_documenti` (tipo segreto), che nessun token legge.
--
--   los_stili            una riga per stile, la legge chi ha Los-editors aperto (`private.los_editors_aperto`)
--   bucket los-editors   privato: video e copertine d'esempio in `stili/<slug>/…`, letti con un link firmato
--                        dagli stessi utenti. Li carica solo il service role (CLI di Supabase).
-- ============================================================================

create table public.los_stili (
  slug        text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  nome        text not null check (char_length(btrim(nome)) between 1 and 60),
  descrizione text not null check (char_length(descrizione) between 1 and 600),
  formato     text not null default '9:16' check (formato in ('9:16', '16:9')),
  durata      text check (char_length(durata) <= 40),
  serve       text[] not null default '{}' check (cardinality(serve) <= 10),
  video       text check (char_length(video) <= 300),
  copertina   text check (char_length(copertina) <= 300),
  richiesta   text not null check (char_length(richiesta) between 1 and 400),
  stato       text not null default 'in_prova' check (stato in ('attivo', 'in_prova')),
  ordine      integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.los_stili enable row level security;
create trigger los_stili_updated_at before update on public.los_stili
  for each row execute procedure extensions.moddatetime(updated_at);

create policy "los_stili: legge chi ha Los-editors" on public.los_stili for select to authenticated
  using ((select private.los_editors_aperto((select auth.uid()))));
create policy "app collegate: niente" on public.los_stili as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('los-editors', 'los-editors', false, 52428800, array['video/mp4', 'image/jpeg'])
on conflict (id) do nothing;

create policy "storage los-editors: legge chi ha Los-editors" on storage.objects for select to authenticated
  using (bucket_id = 'los-editors' and (select private.los_editors_aperto((select auth.uid()))));

-- Il primo stile: retention (style/RETENTION.md di los-video; prova completa: PS-Full rifatto dal piano).
insert into public.los_stili (slug, nome, descrizione, formato, durata, serve, video, copertina, richiesta, stato, ordine)
values (
  'retention',
  'Retention',
  'Ogni 2–3 secondi succede qualcosa di nuovo, e ogni cosa nuova fa vedere la parola che si sente: clip vere a tutto schermo, prove social, schede che entrano a rimbalzo. Chi parla torna sulle frasi di passaggio e sparisce sugli esempi. Un filo a carte coperte («il piano in 3 mosse») tiene fino alla fine, con barra di avanzamento e titolo d''apertura.',
  '9:16',
  '55–65 secondi',
  array['la voce montata (girato o voce)', 'avatar o girato di chi parla (facoltativo)', 'clip vere sul tema'],
  'stili/retention/esempio.mp4',
  'stili/retention/copertina.jpg',
  'Fammi questo video nello stile Retention di Los-editors: ',
  'in_prova',
  1
) on conflict (slug) do nothing;
