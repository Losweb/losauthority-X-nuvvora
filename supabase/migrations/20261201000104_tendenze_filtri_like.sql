-- ============================================================================
-- 20261201000104 · Tendenze: solo Instagram, 5 italiani + 10 stranieri, filtri per like
--
-- Wesley, 01/12/2026: «top 5 italiani, top 10 stranieri, solo da Instagram»; «voglio filtri per like».
-- La ricerca passa all'attore `deepmine/instagram-reels-search` (cerca reel per parola, filtra per età e
-- «mi piace» senza far pagare gli scartati, e dà la trascrizione del parlato). Per ogni mestiere le
-- parole italiane (`hashtag`, ora usate come parole di ricerca) e quelle straniere (`parole_estere`).
-- I filtri e i numeri si cambiano dal gestionale in `tendenze_impostazioni` (una riga sola).
-- ============================================================================

alter table public.tendenze_mestieri
  add column parole_estere text[] not null default '{}' check (cardinality(parole_estere) <= 4);
comment on column public.tendenze_mestieri.hashtag is 'Parole di ricerca italiane (senza #), una per ricerca su Instagram.';
comment on column public.tendenze_mestieri.parole_estere is 'Parole di ricerca straniere (di solito inglese), una per ricerca su Instagram.';

update public.tendenze_mestieri m set parole_estere = v.parole from (values
  ('Avvocato', '{lawyer}'::text[]),
  ('Commercialista', '{accountant}'),
  ('Dentista', '{dentist}'),
  ('Nutrizionista', '{nutritionist}'),
  ('Psicologo', '{therapist}'),
  ('Personal trainer', '{personal trainer}'),
  ('Parrucchiere', '{hairstylist}'),
  ('Estetista', '{esthetician}'),
  ('Fotografo', '{photographer}'),
  ('Agente immobiliare', '{realtor}'),
  ('Architetto e interior', '{interior designer}'),
  ('Fisioterapista', '{physical therapist}'),
  ('Ristorazione', '{restaurant owner}'),
  ('Artigiano', '{small business owner}'),
  ('Social media e marketing', '{social media manager}'),
  ('Coach e formatori', '{business coach}'),
  ('E-commerce e negozi', '{ecommerce}'),
  ('Imprenditori', '{entrepreneur}')
) as v(nome, parole) where m.nome = v.nome;

-- Una parola italiana per mestiere (la prima): la ricerca per parola trova già le varianti.
update public.tendenze_mestieri set hashtag = hashtag[1:1];
alter table public.tendenze_mestieri drop constraint tendenze_mestieri_hashtag_check;
alter table public.tendenze_mestieri add constraint tendenze_mestieri_hashtag_check check (cardinality(hashtag) <= 4);
alter table public.tendenze_mestieri add constraint tendenze_mestieri_parole check (cardinality(hashtag) + cardinality(parole_estere) >= 1);

alter table public.tendenze_video
  add column estero boolean not null default false,
  add column trascrizione text check (char_length(trascrizione) <= 6000);
comment on column public.tendenze_video.estero is 'Video straniero (ricerca con le parole estere): il cliente lo vede tra «Dall''estero».';

-- ---------------------------------------------------------------------------
create table public.tendenze_impostazioni (
  id                boolean primary key default true check (id),
  giorni            smallint not null default 7 check (giorni between 1 and 30),
  min_like_italia   integer not null default 200 check (min_like_italia between 0 and 10000000),
  min_like_estero   integer not null default 1000 check (min_like_estero between 0 and 10000000),
  quanti_italia     smallint not null default 5 check (quanti_italia between 0 and 20),
  quanti_estero     smallint not null default 10 check (quanti_estero between 0 and 20),
  per_parola        smallint not null default 15 check (per_parola between 5 and 50),
  updated_at        timestamptz not null default now()
);
comment on table public.tendenze_impostazioni is 'I filtri della ricerca settimanale dei video (una riga): giorni, «mi piace» minimi per italiani e stranieri, quanti video, quanti reel per parola. Li cambia il team.';
insert into public.tendenze_impostazioni (id) values (true);
create trigger set_updated_at before update on public.tendenze_impostazioni
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.tendenze_impostazioni enable row level security;
create policy "tendenze impostazioni: team legge" on public.tendenze_impostazioni for select to authenticated
  using ((select private.es_team()));
create policy "tendenze impostazioni: team modifica" on public.tendenze_impostazioni for update to authenticated
  using ((select private.es_team())) with check ((select private.es_team()));
create policy "app collegate: niente" on public.tendenze_impostazioni as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
