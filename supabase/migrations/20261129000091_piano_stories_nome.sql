-- ============================================================================
-- 20261129000091 · Piano Stories: il nome del piano
--
-- Richiesta di Wesley del 29/11/2026: su ogni piano un menu «⋯» con Rinomina ed
-- Elimina, e un elenco che regga quando i piani sono tanti. Il nome lo sceglie il
-- cliente (null = la pagina mostra «Settimana del …»).
-- Il cliente ora può aggiornare la propria riga, ma SOLO il nome: contenuto,
-- stato e il resto li scrive solo la funzione aura-stories (service role).
-- ============================================================================

alter table public.piano_stories
  add column nome text check (nome is null or length(btrim(nome)) between 1 and 80);

create function private.piano_stories_solo_nome() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;
  end if;
  if (to_jsonb(new) - 'nome' - 'updated_at') is distinct from (to_jsonb(old) - 'nome' - 'updated_at') then
    raise exception 'Del piano si può cambiare solo il nome.';
  end if;
  return new;
end;
$$;
create trigger piano_stories_solo_nome before update on public.piano_stories
  for each row execute function private.piano_stories_solo_nome();

create policy "piano_stories: rinomina propria o team" on public.piano_stories for update to authenticated
  using (cliente_id = (select auth.uid()) or (select private.es_team()))
  with check (cliente_id = (select auth.uid()) or (select private.es_team()));
