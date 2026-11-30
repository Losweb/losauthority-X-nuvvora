-- ============================================================================
-- 20261130000099 · Mappa di idee: il cliente la corregge a mano
--
-- Richiesta di Wesley del 30/11/2026: sulla mappa si aggiungono ed eliminano rami
-- e parole e si corregge il testo dei box (matita nell'angolo, «+» sul lato).
-- Il cliente (e il team) può aggiornare la propria riga, ma SOLO `contenuto` e solo
-- quando la mappa è `pronto`: stato, richiesta, modello e il resto li scrive solo la
-- funzione aura-mappa (service role). La forma la ripulisce il frontend con
-- `pulisciMappa` (_shared/mappa/forma.ts); il check sulla tabella limita la misura.
-- ============================================================================

create function private.mappa_idee_solo_contenuto() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if old.stato <> 'pronto' then
    raise exception 'La mappa si può cambiare solo quando è pronta.';
  end if;
  if (to_jsonb(new) - 'contenuto' - 'updated_at') is distinct from (to_jsonb(old) - 'contenuto' - 'updated_at') then
    raise exception 'Della mappa si può cambiare solo il contenuto.';
  end if;
  return new;
end;
$$;
create trigger mappa_idee_solo_contenuto before update on public.mappa_idee
  for each row execute function private.mappa_idee_solo_contenuto();

create policy "mappa_idee: modifica propria o team" on public.mappa_idee for update to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()))
  with check (cliente_id = (select auth.uid()) or (select private.es_team()));
