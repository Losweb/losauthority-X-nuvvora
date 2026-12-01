-- ============================================================================
-- 20261201000103 · Tendenze della settimana: video e argomenti leva nella dashboard del cliente
--
-- Richiesta di Wesley del 30/11-01/12/2026: «ogni settimana una lista di video come idee da
-- Instagram e TikTok, di diverse professioni o business, con più like dell'ultima settimana;
-- sotto gli argomenti leva della settimana (news popolari: eventi, star italiane e qualcuna
-- internazionale, film, cronache importanti)»; «escono da soli», «sabato alle 19:00»;
-- automazione con gli actor di Apify e con i video che Wesley salva su Instagram nella
-- cartella «alunni» (li porta Claudio, il suo Claude) o che aggiunge dal gestionale; se un
-- actor non funziona, Aura avvisa subito su Telegram.
--
--   tendenze_settimane → una riga per settimana (il sabato in cui esce) e lo stato del lavoro
--   tendenze_mestieri  → i mestieri da cercare e i loro hashtag (li cambia il team)
--   tendenze_video     → i video della settimana: dalla ricerca (Apify) o di Wesley
--   tendenze_leve      → gli argomenti leva scelti da Aura sulle notizie della settimana
-- I clienti vedono una settimana dal suo sabato alle 19:00 (ora italiana), senza le voci
-- nascoste dal team. Scrive la Edge Function `tendenze` (service role); il team aggiunge i
-- link dei video, nasconde le voci e cura i mestieri. `apify_runs` è jsonb: stato tecnico
-- delle run in corso (come un log), non dati da interrogare.
-- ============================================================================

-- La settimana esce il sabato alle 19:00 ora italiana.
create function private.tendenze_visibile(p_settimana date) returns boolean
language sql stable set search_path = '' as $$
  select ((p_settimana::timestamp + time '19:00') at time zone 'Europe/Rome') <= now()
$$;

-- Il sabato della prossima uscita (oggi, se è sabato prima delle 19:00).
create function private.tendenze_prossima_settimana() returns date
language sql stable set search_path = '' as $$
  with ora as (select (now() at time zone 'Europe/Rome') as t)
  select case
    when extract(isodow from t) = 6 and t::time < time '19:00' then t::date
    else t::date + ((6 - extract(isodow from t)::int + 7) % 7 + case when extract(isodow from t) = 6 then 7 else 0 end)
  end
  from ora
$$;
grant execute on function private.tendenze_visibile(date) to authenticated;
grant execute on function private.tendenze_prossima_settimana() to authenticated;

-- ---------------------------------------------------------------------------
create table public.tendenze_settimane (
  settimana      date primary key check (extract(isodow from settimana) = 6),
  leve_stato     text not null default 'da_fare' check (leve_stato in ('da_fare', 'in_corso', 'fatte', 'errore')),
  video_stato    text not null default 'da_fare' check (video_stato in ('da_fare', 'in_corso', 'fatti', 'errore')),
  apify_runs     jsonb not null default '[]'::jsonb,
  avviata_il     timestamptz,
  errore         text check (char_length(errore) <= 1000),
  avvisato_il    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.tendenze_settimane is 'Una riga per settimana di tendenze (il sabato in cui esce alle 19:00). Scrive la funzione tendenze.';
create trigger set_updated_at before update on public.tendenze_settimane
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
create table public.tendenze_mestieri (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(nome) between 2 and 60),
  hashtag     text[] not null default '{}' check (cardinality(hashtag) between 1 and 4),
  attivo      boolean not null default true,
  ordine      integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (nome)
);
comment on table public.tendenze_mestieri is 'Mestieri e business cercati ogni settimana su Instagram e TikTok, con i loro hashtag (senza #). Li cura il team.';
comment on column public.tendenze_mestieri.hashtag is 'Hashtag senza # (lista di etichette, come clienti.tags): uno per ricerca, su Instagram e su TikTok.';
create trigger set_updated_at before update on public.tendenze_mestieri
  for each row execute procedure extensions.moddatetime (updated_at);

insert into public.tendenze_mestieri (nome, hashtag, ordine) values
  ('Avvocato', '{avvocato,avvocatoitaliano}', 10),
  ('Commercialista', '{commercialista,partitaiva}', 20),
  ('Dentista', '{dentistaitaliano,studiodentistico}', 30),
  ('Nutrizionista', '{nutrizionista,biologanutrizionista}', 40),
  ('Psicologo', '{psicologo,psicologa}', 50),
  ('Personal trainer', '{personaltrainer,personaltraineritalia}', 60),
  ('Parrucchiere', '{parrucchiere,parrucchieri}', 70),
  ('Estetista', '{estetista,centroestetico}', 80),
  ('Fotografo', '{fotografo,fotografomatrimonio}', 90),
  ('Agente immobiliare', '{agenteimmobiliare,immobiliare}', 100),
  ('Architetto e interior', '{architetto,interiordesignitalia}', 110),
  ('Fisioterapista', '{fisioterapista,fisioterapia}', 120),
  ('Ristorazione', '{ristorante,chef}', 130),
  ('Artigiano', '{artigianato,artigianoitaliano}', 140),
  ('Social media e marketing', '{socialmediamanager,marketingdigitale}', 150),
  ('Coach e formatori', '{businesscoach,formazione}', 160),
  ('E-commerce e negozi', '{ecommerce,negozio}', 170),
  ('Imprenditori', '{imprenditore,imprenditoria}', 180);

-- ---------------------------------------------------------------------------
create table public.tendenze_video (
  id                uuid primary key default gen_random_uuid(),
  settimana         date not null default private.tendenze_prossima_settimana() references public.tendenze_settimane (settimana) on delete cascade,
  piattaforma       text not null check (piattaforma in ('instagram', 'tiktok')),
  url               text not null check (url ~* '^https://' and char_length(url) <= 500),
  codice            text not null check (char_length(codice) between 1 and 500),
  origine           text not null check (origine in ('wesley', 'ricerca')),
  stato             text not null default 'da_leggere' check (stato in ('da_leggere', 'pronto', 'scartato', 'errore')),
  mestiere          text check (char_length(mestiere) <= 60),
  autore            text check (char_length(autore) <= 100),
  didascalia        text check (char_length(didascalia) <= 2200),
  pubblicato_il     date,
  mi_piace          bigint check (mi_piace >= 0),
  visualizzazioni   bigint check (visualizzazioni >= 0),
  commenti          bigint check (commenti >= 0),
  copertina_path    text check (char_length(copertina_path) <= 300),
  gancio            text check (char_length(gancio) <= 300),
  perche_funziona   text check (char_length(perche_funziona) <= 700),
  come_rifarlo      text check (char_length(come_rifarlo) <= 700),
  ordine            integer not null default 0,
  nascosto          boolean not null default false,
  tentativi         smallint not null default 0 check (tentativi between 0 and 10),
  lettura_avviata_il timestamptz,
  errore            text check (char_length(errore) <= 500),
  creato_da         uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (settimana, piattaforma, codice)
);
comment on table public.tendenze_video is 'I video delle tendenze di una settimana: dalla ricerca per mestiere (Apify) o scelti da Wesley (gestionale o cartella «alunni» su Instagram). Aura scrive gancio, perché funziona e come rifarlo.';
-- Un video di Wesley entra una volta sola, anche se resta nella cartella salvata per settimane.
create unique index tendenze_video_wesley_una_volta on public.tendenze_video (piattaforma, codice) where origine = 'wesley';
create index tendenze_video_settimana on public.tendenze_video (settimana, stato, ordine);
create trigger set_updated_at before update on public.tendenze_video
  for each row execute procedure extensions.moddatetime (updated_at);

-- Dal link: piattaforma e codice (shortCode di Instagram, id del video TikTok, altrimenti il link).
-- Crea anche la riga della settimana se non c'è ancora (per questo security definer).
create function private.tendenze_video_prepara() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m text[];
begin
  insert into public.tendenze_settimane (settimana) values (new.settimana) on conflict do nothing;
  new.url := btrim(new.url);
  if new.url !~* '^https?://' then new.url := 'https://' || new.url; end if;
  new.url := regexp_replace(new.url, '^http://', 'https://', 'i');
  if new.url ~* 'instagram\.com' then
    new.piattaforma := 'instagram';
    m := regexp_match(new.url, 'instagram\.com/(?:[^/]+/)?(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)', 'i');
  elsif new.url ~* 'tiktok\.com' then
    new.piattaforma := 'tiktok';
    m := regexp_match(new.url, '/video/([0-9]+)', 'i');
  else
    raise exception 'Il link deve essere di Instagram o di TikTok' using errcode = '22023';
  end if;
  new.codice := coalesce(m[1], regexp_replace(new.url, '[?#].*$', ''));
  return new;
end;
$$;
revoke execute on function private.tendenze_video_prepara() from public, anon, authenticated;
create trigger tendenze_video_prepara before insert on public.tendenze_video
  for each row execute function private.tendenze_video_prepara();

-- Dal browser il team può solo aggiungere link (da leggere) e curare testi, ordine e visibilità.
create function private.tendenze_video_solo_team() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then
    if new.origine <> 'wesley' or new.stato <> 'da_leggere' then
      raise exception 'Dal gestionale si aggiungono solo link da leggere';
    end if;
    new.creato_da := auth.uid();
    new.tentativi := 0;
    return new;
  end if;
  if (new.settimana, new.piattaforma, new.url, new.codice, new.origine, new.stato, new.autore, new.didascalia,
      new.pubblicato_il, new.mi_piace, new.visualizzazioni, new.commenti, new.copertina_path, new.tentativi, new.errore, new.creato_da, new.lettura_avviata_il)
     is distinct from
     (old.settimana, old.piattaforma, old.url, old.codice, old.origine, old.stato, old.autore, old.didascalia,
      old.pubblicato_il, old.mi_piace, old.visualizzazioni, old.commenti, old.copertina_path, old.tentativi, old.errore, old.creato_da, old.lettura_avviata_il)
     and not (old.stato = 'errore' and new.stato = 'da_leggere' and new.tentativi = 0 and new.lettura_avviata_il is null
              and (new.settimana, new.url, new.codice, new.origine) is not distinct from (old.settimana, old.url, old.codice, old.origine)) then
    raise exception 'Dal gestionale si cambiano solo testi, ordine e visibilità';
  end if;
  return new;
end;
$$;
create trigger tendenze_video_solo_team before insert or update on public.tendenze_video
  for each row execute function private.tendenze_video_solo_team();

-- Un link nuovo (o da rileggere) fa partire subito la lettura.
create function private.tendenze_video_leggi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stato = 'da_leggere' and (tg_op = 'INSERT' or old.stato is distinct from 'da_leggere') then
    perform private.chiama_edge_function('tendenze');
  end if;
  return null;
end;
$$;
revoke execute on function private.tendenze_video_leggi() from public, anon, authenticated;
create trigger tendenze_video_leggi after insert or update of stato on public.tendenze_video
  for each row execute function private.tendenze_video_leggi();

-- ---------------------------------------------------------------------------
create table public.tendenze_leve (
  id                 uuid primary key default gen_random_uuid(),
  settimana          date not null references public.tendenze_settimane (settimana) on delete cascade,
  ordine             integer not null default 0,
  categoria          text not null check (categoria in ('evento', 'spettacolo', 'cinema_tv', 'musica', 'sport', 'cronaca', 'tecnologia', 'economia', 'costume', 'altro')),
  titolo             text not null check (char_length(titolo) between 3 and 140),
  cosa_succede       text not null check (char_length(cosa_succede) <= 700),
  perche_se_ne_parla text check (char_length(perche_se_ne_parla) <= 500),
  come_usarla        text not null check (char_length(come_usarla) <= 800),
  esempio            text check (char_length(esempio) <= 400),
  fonte_url          text check (fonte_url ~* '^https://' and char_length(fonte_url) <= 800),
  fonte_nome         text check (char_length(fonte_nome) <= 100),
  delicata           boolean not null default false,
  nascosta           boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on table public.tendenze_leve is 'Gli argomenti leva della settimana: notizie popolari che Aura sceglie e spiega come agganciare al proprio mestiere. `delicata` = cronaca da trattare con rispetto, mai per vendere.';
create index tendenze_leve_settimana on public.tendenze_leve (settimana, ordine);
create trigger set_updated_at before update on public.tendenze_leve
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- RLS
alter table public.tendenze_settimane enable row level security;
alter table public.tendenze_mestieri enable row level security;
alter table public.tendenze_video enable row level security;
alter table public.tendenze_leve enable row level security;

create policy "tendenze settimane: team o uscite" on public.tendenze_settimane for select to authenticated
  using ((select private.es_team()) or private.tendenze_visibile(settimana));

create policy "tendenze mestieri: team legge" on public.tendenze_mestieri for select to authenticated
  using ((select private.es_team()));
create policy "tendenze mestieri: team aggiunge" on public.tendenze_mestieri for insert to authenticated
  with check ((select private.es_team()));
create policy "tendenze mestieri: team modifica" on public.tendenze_mestieri for update to authenticated
  using ((select private.es_team())) with check ((select private.es_team()));
create policy "tendenze mestieri: team elimina" on public.tendenze_mestieri for delete to authenticated
  using ((select private.es_team()));

create policy "tendenze video: team o pronti e usciti" on public.tendenze_video for select to authenticated
  using ((select private.es_team()) or (stato = 'pronto' and not nascosto and private.tendenze_visibile(settimana)));
create policy "tendenze video: team aggiunge" on public.tendenze_video for insert to authenticated
  with check ((select private.es_team()));
create policy "tendenze video: team modifica" on public.tendenze_video for update to authenticated
  using ((select private.es_team())) with check ((select private.es_team()));
create policy "tendenze video: team elimina" on public.tendenze_video for delete to authenticated
  using ((select private.es_team()));

create policy "tendenze leve: team o uscite" on public.tendenze_leve for select to authenticated
  using ((select private.es_team()) or (not nascosta and private.tendenze_visibile(settimana)));
create policy "tendenze leve: team modifica" on public.tendenze_leve for update to authenticated
  using ((select private.es_team())) with check ((select private.es_team()));

-- Le app collegate (Claude via MCP) non le vedono (migrazione 102).
create policy "app collegate: niente" on public.tendenze_settimane as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
create policy "app collegate: niente" on public.tendenze_mestieri as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
create policy "app collegate: niente" on public.tendenze_video as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
create policy "app collegate: niente" on public.tendenze_leve as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------
-- Copertine dei video (copie: quelle di Instagram e TikTok scadono dopo pochi giorni).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tendenze', 'tendenze', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "storage tendenze: chi ha l'accesso legge" on storage.objects for select to authenticated
  using (bucket_id = 'tendenze');

-- ---------------------------------------------------------------------------
-- Il giro: ogni 10 minuti (la funzione esce subito se non c'è niente da fare). Il sabato mattina
-- prepara la settimana; nel resto del tempo legge i link nuovi e raccoglie le ricerche finite.
select cron.schedule('tendenze', '*/10 * * * *', $$select private.chiama_edge_function('tendenze')$$);

-- Applicate dopo (01/12/2026): il cron sopra è partito solo dopo il deploy della funzione
-- (migrazione «tendenze_cron») e i link di Google News superano gli 800 caratteri («tendenze_fonte_lunga»):
alter table public.tendenze_leve drop constraint tendenze_leve_fonte_url_check;
alter table public.tendenze_leve add constraint tendenze_leve_fonte_url_check check (fonte_url ~* '^https://' and char_length(fonte_url) <= 2000);
