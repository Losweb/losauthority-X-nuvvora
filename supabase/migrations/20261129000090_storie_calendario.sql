-- ============================================================================
-- 20261129000090 · Calendario delle stories
--
-- Richiesta di Wesley del 29/11/2026: nel Calendario un tasto per passare dal
-- calendario dei video a quello delle stories, «perché dal piano potremmo
-- passarle al calendario, come facciamo con i video», con le schede fatte per
-- le stories.
-- Una riga = le storie di UN giorno (una sequenza): la data, il titolo, a chi
-- parla, cosa deve succedere alla fine, le storie una per una e i messaggi del
-- dopo. Nasce dal Piano Stories («Porta nel calendario»): `piano_id` + `giorno`
-- dicono da dove viene, e riportare lo stesso piano aggiorna le righe invece
-- di raddoppiarle (vincolo unico).
-- `storie` e `dopo` sono documenti JSON, come piano_stories.contenuto: la forma
-- è in supabase/functions/_shared/stories/forma.ts (Storia, RigaDopo).
-- ============================================================================

create table public.storie_calendario (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  data        date not null,
  titolo      text not null check (length(titolo) between 1 and 120),
  per         text check (per is null or length(per) <= 40),
  fine        text check (fine is null or length(fine) <= 200),
  reel        text check (reel is null or length(reel) <= 160),
  storie      jsonb not null default '[]' check (jsonb_typeof(storie) = 'array' and octet_length(storie::text) <= 40000),
  dopo        jsonb not null default '[]' check (jsonb_typeof(dopo) = 'array' and octet_length(dopo::text) <= 8000),
  -- da_fare: da girare; pronta: girata, da pubblicare; pubblicata
  stato       text not null default 'da_fare' check (stato in ('da_fare', 'pronta', 'pubblicata')),
  note        text check (note is null or length(note) <= 2000),
  piano_id    uuid references public.piano_stories (id) on delete set null,
  giorno      text check (giorno is null or giorno in ('lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint storie_calendario_piano_giorno unique (piano_id, giorno)
);
comment on table public.storie_calendario is 'Calendario delle stories (29/11/2026): una riga = le storie di un giorno, con data e stato. Nasce dal Piano Stories («Porta nel calendario»). storie e dopo sono documenti JSON (forma in _shared/stories/forma.ts).';

create index storie_calendario_cliente_idx on public.storie_calendario (cliente_id, data);

create trigger set_updated_at before update on public.storie_calendario
  for each row execute procedure extensions.moddatetime (updated_at);

-- Il cliente non cambia mai proprietario a una riga, e c'è un tetto per cliente.
create function private.storie_calendario_limiti() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.cliente_id is distinct from old.cliente_id then
    raise exception 'Il proprietario di una riga del calendario non si cambia.';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.storie_calendario s where s.cliente_id = new.cliente_id) >= 1000 then
    raise exception 'Hai raggiunto il massimo di giorni nel calendario delle stories.';
  end if;
  return new;
end;
$$;
create trigger storie_calendario_limiti before insert or update on public.storie_calendario
  for each row execute function private.storie_calendario_limiti();

alter table public.storie_calendario enable row level security;
create policy "storie_calendario: lettura propria o team" on public.storie_calendario for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "storie_calendario: inserisce proprietario o team" on public.storie_calendario for insert to authenticated
  with check (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "storie_calendario: aggiorna proprietario o team" on public.storie_calendario for update to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()))
  with check (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "storie_calendario: elimina proprietario o team" on public.storie_calendario for delete to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
revoke all on public.storie_calendario from anon;
