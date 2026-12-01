-- ============================================================================
-- 20261201000121 · Novità della community Skool nella dashboard del cliente
--
-- Wesley, 01/12/2026: «sotto novità su Skool e tendenze; grazie all'actor ogni giorno facciamo vedere le
-- novità degli ultimi post nelle ultime 24 ore». Ogni mattina la Edge Function `skool-novita` legge con
-- l'attore di Apify (`memo23/skool-posts-with-comments-scraper`, tab community, gli stessi cookie delle
-- lezioni) i post pubblicati dal giorno prima e tiene quelli delle ultime 24 ore. Si salva solo il minimo
-- per la scheda (titolo, inizio del testo, autore, link): il post vero si legge su Skool. Dopo 7 giorni si
-- cancellano. Leggono i clienti (sono membri della community) e il team; scrive solo la funzione.
-- ============================================================================

create table public.skool_novita (
  id              uuid primary key default gen_random_uuid(),
  post_id         text not null unique check (char_length(post_id) between 1 and 200),
  titolo          text not null check (char_length(titolo) between 1 and 300),
  anteprima       text check (char_length(anteprima) <= 400),
  autore          text check (char_length(autore) <= 120),
  categoria       text check (char_length(categoria) <= 80),
  url             text not null check (url ~* '^https://www\.skool\.com/' and char_length(url) <= 500),
  pubblicato_il   timestamptz not null,
  commenti        integer check (commenti >= 0),
  mi_piace        integer check (mi_piace >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.skool_novita is 'I post della community Skool delle ultime 24 ore (letti ogni mattina da skool-novita): solo titolo, inizio del testo, autore e link. Si cancellano dopo 7 giorni.';
create index skool_novita_pubblicato on public.skool_novita (pubblicato_il desc);
create trigger set_updated_at before update on public.skool_novita
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.skool_novita enable row level security;
create policy "skool novita: clienti e team leggono" on public.skool_novita for select to authenticated
  using ((select private.es_team()) or exists (select 1 from public.clienti c where c.id = (select auth.uid())));
create policy "app collegate: niente" on public.skool_novita as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- Ogni mattina alle 07:30 (ora italiana in inverno = 06:30 UTC).
select cron.schedule('skool-novita', '30 6 * * *', $$select private.chiama_edge_function('skool-novita')$$);
