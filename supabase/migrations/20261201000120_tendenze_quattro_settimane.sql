-- ============================================================================
-- 20261201000120 · Tendenze: il cliente sfoglia le ultime 4 settimane, poi si azzera
--
-- Wesley, 01/12/2026: «la ricerca è automatica, l'utente può vedere le settimane; ogni 4 settimane si
-- azzera». Le settimane più vecchie di 4 le cancella la funzione `tendenze` (con video e argomenti,
-- in cascata). I video salvati da Wesley nella cartella «alunni» però non devono tornare dentro quando
-- la loro settimana sparisce: si ricordano qui per sempre (solo piattaforma + codice, nessun contenuto).
-- ============================================================================

create table public.tendenze_salvati_visti (
  piattaforma  text not null check (piattaforma in ('instagram', 'tiktok')),
  codice       text not null check (char_length(codice) between 1 and 500),
  visto_il     timestamptz not null default now(),
  primary key (piattaforma, codice)
);
comment on table public.tendenze_salvati_visti is 'I video di Wesley già portati nelle tendenze (cartella «alunni» o link dal gestionale): Claudio controlla qui per non riportare i vecchi quando la loro settimana viene cancellata.';

insert into public.tendenze_salvati_visti (piattaforma, codice)
select piattaforma, codice from public.tendenze_video where origine = 'wesley' on conflict do nothing;

create function private.tendenze_ricorda_salvato() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.origine = 'wesley' then
    insert into public.tendenze_salvati_visti (piattaforma, codice) values (new.piattaforma, new.codice) on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke execute on function private.tendenze_ricorda_salvato() from public, anon, authenticated;
create trigger tendenze_ricorda_salvato after insert on public.tendenze_video
  for each row execute function private.tendenze_ricorda_salvato();

alter table public.tendenze_salvati_visti enable row level security;
create policy "tendenze salvati visti: team legge" on public.tendenze_salvati_visti for select to authenticated
  using ((select private.es_team()));
create policy "app collegate: niente" on public.tendenze_salvati_visti as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
