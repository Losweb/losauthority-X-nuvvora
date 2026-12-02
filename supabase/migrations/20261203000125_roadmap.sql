-- ============================================================================
-- 20261203000125 · La roadmap del percorso, scritta da Aura
--
-- Wesley, 03/12/2026: «voglio che Aura crei il percorso in base alla chiamata 1:1 e ai suoi obiettivi, e che faccia
-- una road map»; «aggiorna a tutti quelli che hanno una chiamata con piano d'azione il loro percorso con Aura; se
-- manca l'onboarding, sarà il primo messaggio da fare; solo dopo potrà creare il suo piano: serve sia il piano
-- d'azione sia l'onboarding». Decisioni: la META viene dagli obiettivi dell'onboarding, la STRADA dalla chiamata (le
-- tappe di `compiti` scritte da Aura); se la chiamata dice altro vince la chiamata; la roadmap prende il posto delle
-- 6 tappe fisse della pagina Percorso.
--
-- Una riga per cliente. `fasi` è un documento (come `piano_stories.contenuto`): [{titolo, dal, al, risultato, perche,
-- tappe: [id di `compiti` senza padre], da_definire}]. Le tappe restano in `compiti` (le spunte sono quelle vere):
-- la roadmap le raggruppa in fasi con le date. `fonte_hash` = impronta di obiettivi + tappe: se cambiano, la
-- funzione `aura-roadmap` la riscrive. Il cliente legge la sua, il team tutte; scrive solo la funzione.
-- ============================================================================

create table public.roadmap (
  cliente_id        uuid primary key references public.clienti (id) on delete cascade,
  stato             text not null default 'in_corso' check (stato in ('in_corso', 'pronta', 'errore')),
  meta              text check (char_length(meta) <= 400),
  meta_onboarding   text check (char_length(meta_onboarding) <= 2000),
  da_evitare        text check (char_length(da_evitare) <= 400),
  partenza          text check (char_length(partenza) <= 300),
  inizio            date,
  fine              date check (fine is null or inizio is null or fine > inizio),
  fasi              jsonb not null default '[]'::jsonb check (jsonb_typeof(fasi) = 'array'),
  fonte_hash        text check (char_length(fonte_hash) <= 128),
  errore            text check (char_length(errore) <= 500),
  tentativi         smallint not null default 0 check (tentativi between 0 and 20),
  modello           text check (char_length(modello) <= 100),
  avviata_il        timestamptz,
  generata_il       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
comment on table public.roadmap is 'La roadmap del percorso del cliente scritta da Aura: meta dagli obiettivi dell''onboarding, fasi con date che raggruppano le tappe del piano d''azione della chiamata (compiti). Scrive solo aura-roadmap.';
comment on column public.roadmap.fasi is 'Documento: [{titolo, dal, al, risultato, perche, tappe: uuid[] di compiti senza padre, da_definire}].';
create trigger set_updated_at before update on public.roadmap
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.roadmap enable row level security;
create policy "roadmap: il cliente la sua, il team tutte" on public.roadmap for select to authenticated
  using ((select private.es_team()) or cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.roadmap as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- Ogni 15 minuti: chi ha piano d'azione di Aura + onboarding inviato e non ha la roadmap (o è cambiato qualcosa).
select cron.schedule('aura-roadmap', '*/15 * * * *', $$select private.chiama_edge_function('aura-roadmap')$$);
