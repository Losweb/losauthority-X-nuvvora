-- ============================================================================
-- 20261203000127 · Laboratorio video: per ora solo «Wesley ME»
--
-- Wesley, 03/12/2026: il Laboratorio video resta chiuso a tutti tranne l'account personale (clienti.account_personale,
-- «Wesley ME»). Gli altri clienti vedono la voce del menu col lucchetto e la pagina «arriva presto».
--
-- UN SOLO INTERRUTTORE: `private.laboratorio_aperto(cliente)`. Lo usano le policy di `laboratorio_video` (insert,
-- update), la policy di caricamento del bucket `laboratorio-video`, la funzione `aura-laboratorio` e il frontend
-- (attraverso `public.laboratorio_aperto()`). Per aprirlo a tutti i clienti basta sostituire il corpo con
-- `select true` (vedi CLAUDE.md, «Laboratorio video: come aprirlo a tutti»).
-- ============================================================================

create function private.laboratorio_aperto(p_cliente uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clienti where id = p_cliente and account_personale)
$$;
revoke all on function private.laboratorio_aperto(uuid) from public, anon;
grant execute on function private.laboratorio_aperto(uuid) to authenticated, service_role;

-- Per il frontend (e la funzione con il service role): un utente chiede solo per sé; il service role per un cliente.
create function public.laboratorio_aperto(p_cliente uuid default null) returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.laboratorio_aperto(
    case when (select auth.role()) = 'service_role' then p_cliente else (select auth.uid()) end
  )
$$;
revoke all on function public.laboratorio_aperto(uuid) from public, anon;
grant execute on function public.laboratorio_aperto(uuid) to authenticated, service_role;

-- Scrivere un video (e caricarne i file) solo se il Laboratorio è aperto per quel cliente.
drop policy "laboratorio_video: il cliente inserisce i suoi" on public.laboratorio_video;
create policy "laboratorio_video: il cliente inserisce i suoi" on public.laboratorio_video for insert to authenticated
  with check (cliente_id = (select auth.uid()) and (select private.laboratorio_aperto((select auth.uid()))));
drop policy "laboratorio_video: il cliente modifica i suoi" on public.laboratorio_video;
create policy "laboratorio_video: il cliente modifica i suoi" on public.laboratorio_video for update to authenticated
  using (cliente_id = (select auth.uid()))
  with check (cliente_id = (select auth.uid()) and (select private.laboratorio_aperto((select auth.uid()))));

drop policy "storage laboratorio-video: cliente carica nella sua cartella" on storage.objects;
create policy "storage laboratorio-video: cliente carica nella sua cartella" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'laboratorio-video'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.laboratorio_aperto((select auth.uid())))
  );
