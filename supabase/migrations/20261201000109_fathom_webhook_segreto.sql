-- ============================================================================
-- 20261201000109 · Fathom: il secret per verificare la firma dei webhook
--
-- Audit di sicurezza del 01/12/2026. Il webhook di Fathom era protetto solo dal token
-- nell'URL. Fathom firma ogni consegna («Standard Webhooks», developers.fathom.ai/webhooks)
-- con un secret `whsec_…` che dà SOLO nella risposta di creazione del webhook:
-- `fathom-webhook-setup` lo salva qui e `fathom-webhook` lo usa per verificare la firma.
-- Una riga sola (il webhook attivo). RLS senza policy: solo service role, come
-- `skool_sessione`. Il secret non esce mai verso il browser.
-- ============================================================================

create table public.fathom_webhook_segreto (
  id            boolean primary key default true check (id),
  webhook_id    text check (webhook_id is null or length(webhook_id) <= 100),
  secret        text not null check (length(secret) between 10 and 200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.fathom_webhook_segreto is
  'Secret del webhook Fathom attivo (verifica della firma in fathom-webhook). RLS senza policy: solo service role.';

create trigger set_updated_at before update on public.fathom_webhook_segreto
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.fathom_webhook_segreto enable row level security;
revoke all on public.fathom_webhook_segreto from anon, authenticated;

-- Checklist del progetto: ogni tabella nuova ha la restrittiva per le app collegate (migrazione 102).
create policy "app collegate: niente" on public.fathom_webhook_segreto as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));
