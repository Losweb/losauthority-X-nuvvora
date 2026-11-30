-- ============================================================================
-- 20261130000095 · Piano Stories: le storie si possono completare
--
-- Richiesta di Wesley del 30/11/2026: il Claude del cliente, collegato al sito
-- con «Collega Claude» (server MCP, worker/mcp/storie.ts), legge il piano di
-- storie scritto da Aura e completa le parti tra [parentesi quadre] con i fatti
-- veri del cliente. Lavora con il token del cliente, quindi vale la RLS.
-- Fino a oggi dal browser si poteva cambiare solo il `nome` (migrazione 91).
-- Ora anche `contenuto`, ma solo su un piano «pronto» (mentre Aura scrive, o se
-- ha sbagliato, no). Stato, errore, richiesta, modello e proprietario restano
-- solo della funzione aura-stories (service role). Il contenuto lo ripulisce il
-- server MCP con `pulisciPiano`, e il sito lo ripulisce di nuovo quando lo legge.
-- ============================================================================

create or replace function private.piano_stories_solo_nome() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if (to_jsonb(new) - 'nome' - 'contenuto' - 'updated_at') is distinct from (to_jsonb(old) - 'nome' - 'contenuto' - 'updated_at') then
    raise exception 'Del piano si possono cambiare solo il nome e le storie.';
  end if;
  if new.contenuto is distinct from old.contenuto and old.stato <> 'pronto' then
    raise exception 'Le storie si possono cambiare solo quando Aura ha finito di scrivere il piano.';
  end if;
  return new;
end;
$$;

comment on function private.piano_stories_solo_nome() is
  'Dal browser (cliente o team) del piano si cambiano solo nome e contenuto, e il contenuto solo se il piano è pronto (30/11/2026). Il service role di aura-stories scrive tutto.';
