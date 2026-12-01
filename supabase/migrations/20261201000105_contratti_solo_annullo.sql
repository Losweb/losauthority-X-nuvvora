-- ============================================================================
-- 20261201000105 · Contratti: dal browser solo «Annulla»
--
-- Audit di sicurezza del 01/12/2026. La policy «contratti: finance aggiorna» (migrazione 28)
-- vale su tutte le colonne: admin e staff_fatture potevano riscrivere via API un contratto
-- già firmato (testo, impronta, firme, prezzo) o portarlo a «pagato» senza passare da
-- `contratti-admin`, e cambiando stato/cliente_id far scattare `contratti_fine_programma`.
-- Il gestionale aggiorna `contratti` in un solo punto: annulla un invito non ancora firmato
-- (useContratti.ts). Tutto il resto lo fanno le Edge Functions col service role.
-- Il trigger blocca solo le richieste dell'API con un utente (ruolo `authenticated`):
-- service role, cron e SQL Editor restano liberi (correzioni a mano comprese).
-- ============================================================================

create function private.contratti_solo_annullo() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if coalesce((select auth.role()), '') <> 'authenticated' then
    return new;
  end if;
  if old.stato not in ('inviato', 'compilato')
     or new.stato <> 'annullato'
     or (to_jsonb(new) - 'stato' - 'annullato_il' - 'updated_at') is distinct from (to_jsonb(old) - 'stato' - 'annullato_il' - 'updated_at') then
    raise exception 'Dal gestionale un contratto si può solo annullare, e solo prima della firma.';
  end if;
  return new;
end;
$$;

create trigger contratti_solo_annullo before update on public.contratti
  for each row execute function private.contratti_solo_annullo();
