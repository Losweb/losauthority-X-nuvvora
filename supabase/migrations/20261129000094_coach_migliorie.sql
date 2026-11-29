-- ============================================================================
-- 20261129000094 · Wesley Coach: conosce il cliente, si fa votare, si mette alla prova
--
-- Richiesta di Wesley del 29/11/2026 («facciamo le cose da fare subito; sistema i
-- 2000 caratteri dell'onboarding»):
-- 1. coach_riassunti: il riassunto della scheda onboarding scritto UNA volta da un
--    modello piccolo (aura-coach), al posto della scheda tagliata a 2000 caratteri
--    (le schede vanno da ~8.700 a 14.000). Si riscrive solo quando la scheda cambia
--    (fonte_hash). Lo scrive solo la funzione; il team legge.
-- 2. coach_messaggi.valutazione (-1/1) + valutata_il: il pollice del cliente sotto
--    ogni risposta, solo con public.coach_valuta (nessuna policy di UPDATE: il
--    cliente non tocca altro). coach_messaggi.scoperta: il coach la segna quando
--    il materiale di Wesley non copre il dubbio (marcatore <scoperta/> nel testo).
-- 3. coach_prove: le risposte del test fisso di domande (funzione coach-prova),
--    per confrontare il coach prima e dopo un cambio di metodo o di modello.
-- 4. cron coach-riepilogo: il lunedì alle 7 UTC (prima della live) Telegram a
--    Wesley con le domande scoperte e le risposte col pollice giù della settimana.
-- ============================================================================

-- 1) Riassunto dell'onboarding per il coach ------------------------------------
create table public.coach_riassunti (
  cliente_id  uuid primary key references public.clienti (id) on delete cascade,
  riassunto   text not null check (length(riassunto) between 50 and 6000),
  fonte_hash  text not null check (length(fonte_hash) between 8 and 128),
  modello     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.coach_riassunti is 'Wesley Coach: riassunto della scheda onboarding (una volta per versione della scheda). Scrive solo aura-coach; il team legge.';

create trigger set_updated_at before update on public.coach_riassunti
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.coach_riassunti enable row level security;
create policy "coach riassunti: team legge" on public.coach_riassunti for select to authenticated
  using ((select private.es_team()));

-- 2) Voto e domande scoperte ----------------------------------------------------
alter table public.coach_messaggi
  add column valutazione smallint check (valutazione is null or valutazione in (-1, 1)),
  add column valutata_il timestamptz,
  add column scoperta boolean not null default false;

comment on column public.coach_messaggi.valutazione is '1 = utile, -1 = non utile (pollice del cliente su una risposta di Aura). Solo via public.coach_valuta.';
comment on column public.coach_messaggi.scoperta is 'true = il materiale di Wesley non copriva il dubbio (lo segna aura-coach): va nel riepilogo del lunedì.';

create index coach_messaggi_riepilogo_idx on public.coach_messaggi (created_at)
  where ruolo = 'aura' and (scoperta or valutazione = -1);

create or replace function public.coach_valuta(p_messaggio uuid, p_voto smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Non autorizzato' using errcode = '42501'; end if;
  if p_voto is not null and p_voto not in (-1, 1) then raise exception 'Voto non valido'; end if;
  update public.coach_messaggi
     set valutazione = p_voto,
         valutata_il = case when p_voto is null then null else now() end
   where id = p_messaggio
     and cliente_id = auth.uid()
     and ruolo = 'aura'
     and stato = 'completato';
  if not found then raise exception 'Risposta non trovata' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function public.coach_valuta(uuid, smallint) from public, anon;
grant execute on function public.coach_valuta(uuid, smallint) to authenticated;

-- 3) Prove del coach --------------------------------------------------------------
create table public.coach_prove (
  id          uuid primary key default gen_random_uuid(),
  giro        uuid not null,
  ordine      smallint not null check (ordine between 0 and 99),
  cliente_id  uuid not null references public.clienti (id) on delete cascade,
  domanda     text not null check (length(domanda) between 3 and 4000),
  risposta    text check (risposta is null or length(risposta) <= 20000),
  lezioni     jsonb not null default '[]'::jsonb check (jsonb_typeof(lezioni) = 'array'),
  scoperta    boolean not null default false,
  errore      text check (errore is null or length(errore) <= 500),
  modello     text,
  metodo_hash text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (giro, ordine)
);
comment on table public.coach_prove is 'Wesley Coach: le risposte al test fisso di domande (coach-prova), un giro per volta. Il cliente vero non le vede; il team legge.';

create trigger set_updated_at before update on public.coach_prove
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.coach_prove enable row level security;
create policy "coach prove: team legge" on public.coach_prove for select to authenticated
  using ((select private.es_team()));

-- 4) Riepilogo del lunedì --------------------------------------------------------
select cron.unschedule('coach-riepilogo') where exists (select 1 from cron.job where jobname = 'coach-riepilogo');
select cron.schedule('coach-riepilogo', '0 7 * * 1', $$select private.chiama_edge_function('coach-riepilogo')$$);
