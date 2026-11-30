-- Workflow: nuova fase «Programmato» (30/11/2026, Wesley: «aggiungere "programmato", per il video che
-- ancora non è uscito ma è programmato»). Sta tra «Pronto per upload» e «Pubblicato»: «Pubblicato» resta
-- solo per i video già usciti (è l'unica fase con `pubblicato_il`, check `contenuti_pubblicato_coerente`).

alter table public.contenuti drop constraint contenuti_stato_check;
alter table public.contenuti add constraint contenuti_stato_check
  check (stato in ('fase_script', 'da_registrare', 'da_editare', 'pronto_upload', 'programmato', 'pubblicato'));
