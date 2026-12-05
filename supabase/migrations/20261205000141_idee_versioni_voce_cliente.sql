-- ============================================================================
-- 20261205000141 · Idea Script: lavorare sul copy insieme ad Aura
--
-- Wesley, 05/12/2026: «che una volta date le idee l'utente possa ragionare insieme per cambiare parti del copy
-- a seconda delle richieste, come faccio qui con te (Claude Code)»; «e tutto questo può servire ad Aura per
-- imparare stile di parlato e visione del cliente?».
--
-- idee.versione_di  una versione PRECEDENTE di un'idea che Aura ha modificato: la riga corrente tiene lo stesso id
--                   (resta salvata se lo era), la versione di prima diventa una riga «scartata» con versione_di =
--                   id dell'idea. La pagina non la mostra come card: la mostra dentro la card («Versione
--                   precedente», «Rimetti questa»).
-- voce_cliente      «Cosa Aura ha imparato di te»: note brevi sulla VOCE (come parla, cosa non dice mai, come apre
--                   e chiude) e sulla VISIONE (come la pensa sul suo lavoro) del cliente, ricavate dalle sue
--                   correzioni in Idea Script. Le scrive aura-idee (service role); il cliente le vede, le corregge
--                   e le cancella. Entrano in ogni prompt di Idea Script.
-- ============================================================================

alter table public.idee add column versione_di uuid references public.idee (id) on delete cascade;
comment on column public.idee.versione_di is 'Se valorizzata, questa riga è una versione precedente dell''idea indicata (modificata da Aura). Stato sempre scartata.';
create index idee_versione_di_idx on public.idee (versione_di) where versione_di is not null;
alter table public.idee add constraint idee_versione_scartata check (versione_di is null or stato = 'scartata');

create table public.voce_cliente (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  tipo        text not null check (tipo in ('voce', 'visione')),
  testo       text not null check (char_length(btrim(testo)) between 3 and 400),
  -- Quante volte il cliente l'ha confermata con una correzione: più è alta, più conta.
  conferme    integer not null default 1 check (conferme between 1 and 1000),
  origine     text not null default 'idee' check (origine in ('idee', 'cliente')),
  -- La risposta di Aura in cui l'ha imparata (per mostrarlo nella conversazione).
  messaggio_id uuid references public.idee_messaggi (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.voce_cliente is 'Cosa Aura ha imparato del cliente dalle sue correzioni in Idea Script: voce (come parla) e visione (come la pensa). Scrive aura-idee; il cliente corregge ed elimina.';
create index voce_cliente_cliente_idx on public.voce_cliente (cliente_id, tipo, created_at);
create trigger set_updated_at before update on public.voce_cliente
  for each row execute procedure extensions.moddatetime (updated_at);

-- Dal browser: il cliente aggiunge (origine cliente) e corregge solo tipo e testo; massimo 80 note.
create function private.voce_cliente_regole() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.origine := 'cliente';
    new.conferme := 1;
    new.messaggio_id := null;
    if (select count(*) from public.voce_cliente v where v.cliente_id = new.cliente_id) >= 80 then
      raise exception 'Hai già 80 note: eliminane qualcuna prima di aggiungerne altre.' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.cliente_id is distinct from old.cliente_id or new.origine is distinct from old.origine
     or new.conferme is distinct from old.conferme or new.messaggio_id is distinct from old.messaggio_id then
    raise exception 'Di una nota si cambiano solo il tipo e il testo.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.voce_cliente_regole() from public, anon, authenticated;
create trigger voce_cliente_regole before insert or update on public.voce_cliente
  for each row execute function private.voce_cliente_regole();

alter table public.voce_cliente enable row level security;
create policy "voce_cliente: lettura propria o team" on public.voce_cliente for select to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()));
create policy "voce_cliente: il cliente aggiunge le sue" on public.voce_cliente for insert to authenticated
  with check (cliente_id = (select auth.uid()));
create policy "voce_cliente: il cliente corregge le sue" on public.voce_cliente for update to authenticated
  using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));
create policy "voce_cliente: il cliente elimina le sue" on public.voce_cliente for delete to authenticated
  using (cliente_id = (select auth.uid()));
create policy "app collegate: niente" on public.voce_cliente as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
revoke all on public.voce_cliente from anon;
