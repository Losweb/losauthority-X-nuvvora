-- ============================================================================
-- 20261203000126 · Laboratorio video
--
-- Wesley, 03/12/2026: i clienti UPSCALE portano i loro reel già pubblicati, di due tipi: quelli che HANNO FUNZIONATO
-- (per capire perché e costruire la loro logica) e quelli DA MIGLIORARE (Aura guarda dove la gente è uscita e come
-- correggerlo). Dati privati del cliente (il team legge tutto). Analisi automatica di Aura (il cliente preme
-- «Analizza»). Il video non lascia il computer del cliente: il browser estrae l'audio (mp3 mono piccolo) e i
-- fotogrammi (fogli da 10 fotogrammi, uno ogni 0,5 s) e carica solo quelli nel bucket privato `laboratorio-video`.
--
-- `curva`, `trascrizione` e `analisi` sono documenti jsonb (eccezione documentata come `piano_stories.contenuto`):
--   curva        [{t: secondi, p: percentuale}], il primo punto è 0 s → 100 %;
--   trascrizione [{startMs, endMs, text}] parole di Whisper, la scrive Aura;
--   analisi      {quadro, momenti: [{da, a, tipo, cosa_succede, causa, alternativa, correzione}], da_tenere,
--                 da_ripetere?, top3}, la scrive Aura.
-- Stato, trascrizione, analisi ed errore li scrive solo la funzione `aura-laboratorio` (service role): trigger
-- `laboratorio_video_solo_aura`. `laboratorio_logica`: una riga per cliente, «Tieni quando… / Perdi quando…»
-- scritta da Aura dalle analisi pronte (da 2 in su); il cliente la legge e basta.
-- ============================================================================

create table public.laboratorio_video (
  id                uuid primary key default gen_random_uuid(),
  cliente_id        uuid not null references public.clienti (id) on delete cascade,
  titolo            text not null check (char_length(btrim(titolo)) between 1 and 120),
  esito             text not null check (esito in ('ha_funzionato', 'da_migliorare')),
  piattaforma       text not null default 'instagram' check (piattaforma in ('instagram', 'tiktok', 'youtube', 'altro')),
  durata_s          numeric(7, 2) not null check (durata_s > 0 and durata_s <= 900),
  visualizzazioni   integer check (visualizzazioni is null or visualizzazioni >= 0),
  curva             jsonb not null check (
                      jsonb_typeof(curva) = 'array'
                      and jsonb_array_length(curva) between 2 and 60
                      and (curva -> 0 ->> 't')::numeric = 0
                      and (curva -> 0 ->> 'p')::numeric = 100
                    ),
  trascrizione      jsonb check (trascrizione is null or jsonb_typeof(trascrizione) = 'array'),
  fogli             text[] not null default '{}' check (cardinality(fogli) <= 200),
  stato             text not null default 'bozza' check (stato in ('bozza', 'in_corso', 'pronta', 'errore')),
  analisi           jsonb check (analisi is null or jsonb_typeof(analisi) = 'object'),
  errore            text check (char_length(errore) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
comment on table public.laboratorio_video is 'Laboratorio video: i reel pubblicati del cliente (hanno funzionato / da migliorare) con la curva di retention; Aura scrive trascrizione e analisi (aura-laboratorio).';
comment on column public.laboratorio_video.curva is 'Documento: [{t: secondi, p: percentuale}], primo punto 0 s → 100 %.';
comment on column public.laboratorio_video.trascrizione is 'Documento scritto da Aura: [{startMs, endMs, text}] (parole di whisper-1).';
comment on column public.laboratorio_video.fogli is 'Percorsi nel bucket laboratorio-video dei fogli di fotogrammi (uno ogni 5 s, 10 fotogrammi da 0,5 s).';
comment on column public.laboratorio_video.analisi is 'Documento scritto da Aura: {quadro, momenti[], da_tenere[], da_ripetere[]?, top3[]}.';
create index laboratorio_video_cliente_idx on public.laboratorio_video (cliente_id, created_at desc);
create trigger set_updated_at before update on public.laboratorio_video
  for each row execute procedure extensions.moddatetime (updated_at);

-- Stato, trascrizione, analisi ed errore: solo Aura. Curva, durata e fogli si toccano solo prima dell'analisi.
create function private.laboratorio_video_solo_aura() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.stato := 'bozza';
    new.trascrizione := null;
    new.analisi := null;
    new.errore := null;
    return new;
  end if;
  if new.cliente_id is distinct from old.cliente_id then
    raise exception 'Il video non cambia proprietario.' using errcode = '42501';
  end if;
  if new.stato is distinct from old.stato or new.trascrizione is distinct from old.trascrizione
     or new.analisi is distinct from old.analisi or new.errore is distinct from old.errore then
    raise exception 'Lo stato e l''analisi li scrive Aura.' using errcode = '42501';
  end if;
  if old.stato = 'in_corso' then
    raise exception 'Aura sta guardando questo video: aspetta che finisca.' using errcode = '42501';
  end if;
  if old.stato = 'pronta' and (new.curva is distinct from old.curva or new.durata_s is distinct from old.durata_s
     or new.fogli is distinct from old.fogli) then
    raise exception 'La curva di un video già analizzato non si cambia.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.laboratorio_video_solo_aura() from public, anon, authenticated;
create trigger laboratorio_video_solo_aura before insert or update on public.laboratorio_video
  for each row execute function private.laboratorio_video_solo_aura();

alter table public.laboratorio_video enable row level security;
create policy "laboratorio_video: lettura propria o team" on public.laboratorio_video for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "laboratorio_video: il cliente inserisce i suoi" on public.laboratorio_video for insert to authenticated
  with check (cliente_id = (select auth.uid()));
create policy "laboratorio_video: il cliente modifica i suoi" on public.laboratorio_video for update to authenticated
  using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));
create policy "laboratorio_video: il cliente elimina i suoi" on public.laboratorio_video for delete to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.laboratorio_video as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------
-- La logica personale del cliente: la scrive solo Aura (service role), il cliente la legge.
create table public.laboratorio_logica (
  cliente_id   uuid primary key references public.clienti (id) on delete cascade,
  testo        text not null check (char_length(testo) between 1 and 3000),
  basata_su    integer not null check (basata_su >= 2),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.laboratorio_logica is 'Laboratorio video: «Tieni quando… / Perdi quando…» scritto da Aura dalle analisi pronte del cliente (basata_su = quante). Scrive solo aura-laboratorio.';
create trigger set_updated_at before update on public.laboratorio_logica
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.laboratorio_logica enable row level security;
create policy "laboratorio_logica: lettura propria o team" on public.laboratorio_logica for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "app collegate: niente" on public.laboratorio_logica as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------
-- Fogli di fotogrammi (jpeg) e audio estratto (mp3, cancellato dopo la trascrizione). Cartella = cliente_id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('laboratorio-video', 'laboratorio-video', false, 2097152, array['image/jpeg', 'audio/mpeg'])
on conflict (id) do nothing;

create policy "storage laboratorio-video: lettura propria o team" on storage.objects for select to authenticated
  using (bucket_id = 'laboratorio-video' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_team())));
create policy "storage laboratorio-video: cliente carica nella sua cartella" on storage.objects for insert to authenticated
  with check (bucket_id = 'laboratorio-video' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage laboratorio-video: cliente elimina nella sua cartella" on storage.objects for delete to authenticated
  using (bucket_id = 'laboratorio-video' and (storage.foldername(name))[1] = (select auth.uid())::text);
