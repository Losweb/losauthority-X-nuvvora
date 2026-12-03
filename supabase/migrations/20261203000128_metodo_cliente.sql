-- ============================================================================
-- 20261203000128 · La banca del metodo («Spiegami come lavori», dentro la fase Offerta)
--
-- Wesley, 03/12/2026: gli script di Aura devono usare il metodo vero del cliente (i suoi passi, le sue regole,
-- i suoi casi), non solo cose trovate in rete. «L'intervista potrebbe stare dentro la sezione Offerta:
-- "spiegami come lavori". L'utente potrebbe chattare o passare un PDF o documento con tutte queste informazioni,
-- così si crea la sua banca dati da usare in questi casi.»
--
-- metodo_pezzi      la banca: una riga = un fatto del suo metodo, detto da lui (passo, regola, errore, caso,
--                   numero, frase, strumento, limite). La riempiono Aura (chat e documenti, service role) e il
--                   cliente a mano; il cliente corregge ed elimina i suoi. La leggono `aura-idee` e gli altri agenti.
-- metodo_messaggi   la conversazione dell'intervista (una per cliente). Scrive solo la funzione `aura-metodo`.
-- metodo_documenti  i documenti caricati (bucket privato `metodo`): Aura li legge e ne ricava i pezzi.
-- idee_messaggi.idea_id  la matita di Crea idee: il messaggio del cliente chiede di modificare QUESTA idea.
-- ============================================================================

create table public.metodo_documenti (
  id             uuid primary key default gen_random_uuid(),
  cliente_id     uuid not null references public.clienti (id) on delete cascade,
  nome           text not null check (char_length(btrim(nome)) between 1 and 200),
  storage_path   text not null check (char_length(storage_path) between 3 and 300),
  dimensione     integer not null check (dimensione > 0 and dimensione <= 15728640),
  stato          text not null default 'da_leggere' check (stato in ('da_leggere', 'in_corso', 'letto', 'non_leggibile', 'errore')),
  pezzi_trovati  integer not null default 0 check (pezzi_trovati >= 0),
  errore         text check (char_length(errore) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Il file sta nella cartella del cliente: il percorso lo scrive il browser.
  constraint metodo_documenti_cartella check (storage_path like cliente_id::text || '/%' and storage_path not like '%..%')
);
comment on table public.metodo_documenti is 'Banca del metodo: documenti caricati dal cliente (bucket metodo). aura-metodo li legge e ne ricava i pezzi; stato, pezzi_trovati ed errore li scrive solo la funzione.';
create index metodo_documenti_cliente_idx on public.metodo_documenti (cliente_id, created_at desc);
create trigger set_updated_at before update on public.metodo_documenti
  for each row execute procedure extensions.moddatetime (updated_at);

create table public.metodo_pezzi (
  id            uuid primary key default gen_random_uuid(),
  cliente_id    uuid not null references public.clienti (id) on delete cascade,
  tipo          text not null check (tipo in ('passo', 'regola', 'errore', 'caso', 'numero', 'frase', 'strumento', 'limite')),
  testo         text not null check (char_length(btrim(testo)) between 3 and 1200),
  origine       text not null default 'cliente' check (origine in ('chat', 'documento', 'idee', 'cliente')),
  documento_id  uuid references public.metodo_documenti (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.metodo_pezzi is 'Banca del metodo: una riga = un fatto vero su come lavora il cliente, con le sue parole. origine: chat (intervista), documento, idee (detto in Crea idee), cliente (scritto a mano).';
comment on column public.metodo_pezzi.tipo is 'passo del metodo · regola (cosa fa fare o vieta) · errore che vede fare · caso di un cliente · numero (tempi, quantità, risultati) · frase che dice o che gli dicono · strumento che usa · limite (cosa non fa).';
create index metodo_pezzi_cliente_idx on public.metodo_pezzi (cliente_id, tipo, created_at);
create trigger set_updated_at before update on public.metodo_pezzi
  for each row execute procedure extensions.moddatetime (updated_at);

create table public.metodo_messaggi (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  ruolo       text not null check (ruolo in ('cliente', 'aura')),
  contenuto   text not null default '' check (char_length(contenuto) <= 12000),
  stato       text not null default 'completato' check (stato in ('in_corso', 'completato', 'errore')),
  errore      text check (char_length(errore) <= 500),
  modello     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.metodo_messaggi is 'Banca del metodo: la conversazione «Spiegami come lavori» tra cliente e Aura (una per cliente). Scrive solo aura-metodo.';
create index metodo_messaggi_cliente_idx on public.metodo_messaggi (cliente_id, created_at);
create trigger set_updated_at before update on public.metodo_messaggi
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- Regole che il browser non può saltare.
create function private.metodo_pezzi_regole() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    -- Dal browser un pezzo è sempre scritto a mano dal cliente.
    new.origine := 'cliente';
    new.documento_id := null;
    if (select count(*) from public.metodo_pezzi p where p.cliente_id = new.cliente_id) >= 400 then
      raise exception 'La banca è piena: elimina qualche pezzo prima di aggiungerne altri.' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.cliente_id is distinct from old.cliente_id or new.origine is distinct from old.origine
     or new.documento_id is distinct from old.documento_id then
    raise exception 'Di un pezzo si cambiano solo il tipo e il testo.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.metodo_pezzi_regole() from public, anon, authenticated;
create trigger metodo_pezzi_regole before insert or update on public.metodo_pezzi
  for each row execute function private.metodo_pezzi_regole();

create function private.metodo_documenti_regole() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.stato := 'da_leggere';
    new.pezzi_trovati := 0;
    new.errore := null;
    if (select count(*) from public.metodo_documenti d where d.cliente_id = new.cliente_id) >= 10 then
      raise exception 'Puoi tenere al massimo 10 documenti: eliminane uno prima.' using errcode = '42501';
    end if;
    return new;
  end if;
  raise exception 'Il documento lo aggiorna Aura quando lo legge.' using errcode = '42501';
end;
$$;
revoke execute on function private.metodo_documenti_regole() from public, anon, authenticated;
create trigger metodo_documenti_regole before insert or update on public.metodo_documenti
  for each row execute function private.metodo_documenti_regole();

-- ---------------------------------------------------------------------------
alter table public.metodo_pezzi enable row level security;
create policy "metodo_pezzi: lettura propria o team" on public.metodo_pezzi for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "metodo_pezzi: il cliente aggiunge i suoi" on public.metodo_pezzi for insert to authenticated
  with check (cliente_id = (select auth.uid()));
create policy "metodo_pezzi: il cliente corregge i suoi" on public.metodo_pezzi for update to authenticated
  using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));
create policy "metodo_pezzi: il cliente elimina i suoi" on public.metodo_pezzi for delete to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.metodo_pezzi as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

alter table public.metodo_messaggi enable row level security;
create policy "metodo_messaggi: lettura propria o team" on public.metodo_messaggi for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "app collegate: niente" on public.metodo_messaggi as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

alter table public.metodo_documenti enable row level security;
create policy "metodo_documenti: lettura propria o team" on public.metodo_documenti for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "metodo_documenti: il cliente carica i suoi" on public.metodo_documenti for insert to authenticated
  with check (cliente_id = (select auth.uid()));
create policy "metodo_documenti: il cliente elimina i suoi" on public.metodo_documenti for delete to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.metodo_documenti as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

-- ---------------------------------------------------------------------------
-- I documenti (PDF e testo, 15 MB). Cartella = cliente_id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('metodo', 'metodo', false, 15728640, array['application/pdf', 'text/plain', 'text/markdown'])
on conflict (id) do nothing;

create policy "storage metodo: lettura propria o team" on storage.objects for select to authenticated
  using (bucket_id = 'metodo' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_team())));
create policy "storage metodo: cliente carica nella sua cartella" on storage.objects for insert to authenticated
  with check (bucket_id = 'metodo' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage metodo: cliente elimina nella sua cartella" on storage.objects for delete to authenticated
  using (bucket_id = 'metodo' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- La matita di Crea idee: il messaggio del cliente dice quale idea vuole modificare (come stile_id).
alter table public.idee_messaggi add column idea_id uuid references public.idee (id) on delete set null;
comment on column public.idee_messaggi.idea_id is 'Crea idee, matita: l''idea che il cliente chiede di modificare con questo messaggio (null = messaggio normale).';
