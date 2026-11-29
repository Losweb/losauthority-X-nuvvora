-- ============================================================================
-- 20261129000092 · Storie per oggi
--
-- Richiesta di Wesley del 29/11/2026: nel Piano Stories una divisione tra il
-- piano settimanale e «creami un set di storie per oggi», che Aura dà
-- direttamente in chat; se il cliente lo vuole usare, lo porta nel calendario.
-- Una riga = un messaggio della chat (una sola chat per cliente, come Wesley
-- Coach): il cliente chiede, Aura risponde con due righe e, di solito, il set di
-- storie del giorno (`giorno`, stessa forma di un giorno del piano: forma.ts,
-- GiornoPiano). `calendario_id` = il giorno del calendario in cui è stato
-- portato (si svuota da solo se lo si toglie dal calendario).
-- Scrive la funzione aura-stories (service role); il cliente cambia solo
-- `calendario_id` (trigger) e può cancellare la propria chat.
-- ============================================================================

create table public.storie_oggi (
  id            uuid primary key default gen_random_uuid(),
  cliente_id    uuid not null references public.clienti (id) on delete cascade,
  ruolo         text not null check (ruolo in ('cliente', 'aura')),
  testo         text not null default '' check (length(testo) <= 3000),
  giorno        jsonb check (giorno is null or (jsonb_typeof(giorno) = 'object' and octet_length(giorno::text) <= 30000)),
  stato         text not null default 'completato' check (stato in ('in_corso', 'completato', 'errore')),
  errore        text check (errore is null or length(errore) <= 300),
  modello       text check (modello is null or length(modello) <= 60),
  calendario_id uuid references public.storie_calendario (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.storie_oggi is 'Storie per oggi (29/11/2026): la chat del cliente con Aura per il set di storie del giorno. Una riga per messaggio; giorno = il set (forma GiornoPiano in _shared/stories/forma.ts); calendario_id = dove è stato portato.';

create index storie_oggi_cliente_idx on public.storie_oggi (cliente_id, created_at desc);

create trigger set_updated_at before update on public.storie_oggi
  for each row execute procedure extensions.moddatetime (updated_at);

-- Dal browser si cambia solo calendario_id (quando il set va nel calendario).
create function private.storie_oggi_solo_calendario() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if (to_jsonb(new) - 'calendario_id' - 'updated_at') is distinct from (to_jsonb(old) - 'calendario_id' - 'updated_at') then
    raise exception 'Di un messaggio si può cambiare solo il giorno del calendario.';
  end if;
  return new;
end;
$$;
create trigger storie_oggi_solo_calendario before update on public.storie_oggi
  for each row execute function private.storie_oggi_solo_calendario();

alter table public.storie_oggi enable row level security;
create policy "storie_oggi: lettura propria o team" on public.storie_oggi for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "storie_oggi: aggiorna propria o team" on public.storie_oggi for update to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()))
  with check (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "storie_oggi: elimina propria o team" on public.storie_oggi for delete to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
revoke all on public.storie_oggi from anon;
