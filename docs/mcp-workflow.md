# Server MCP del Workflow («Collega Claude»)

Dal 13/11/2026 ogni cliente può collegare il **suo** Claude (piano a pagamento) al proprio Workflow,
e anche admin e staff possono collegare il loro e lavorare sui Workflow di tutti i clienti:
Claude legge, crea e aggiorna le schede dei video (titolo, fase, tipologia, giorno e ora, script,
descrizione, link Drive, riferimenti, note, programmazione TikTok/Instagram/YouTube). Non può eliminarle.
Dal 30/11/2026 legge e completa anche il Piano Stories e il calendario delle stories (vedi «Strumenti delle storie»).

## Come è fatto

```
Claude ──POST /mcp (Bearer)──▶ Worker Cloudflare (worker/index.ts) ──token del cliente──▶ Supabase (RLS)
   │                                   │
   │ 401 + WWW-Authenticate            └─ /.well-known/oauth-protected-resource[/mcp] → server OAuth = Supabase Auth
   ▼
Supabase Auth OAuth 2.1 (registrazione dinamica, PKCE) ──▶ /oauth/consent (ConsensoPage) ──▶ Consenti/Rifiuta
```

- **Worker**: `worker/index.ts`. `wrangler.jsonc` ha `main` e `assets.run_worker_first` solo per `/mcp` e
  `/.well-known/oauth-protected-resource*`; tutto il resto lo servono gli assets come prima (SPA).
  Il build del plugin Cloudflare ora scrive `dist/client` (assets) e `dist/losauthority_x_nuvvora` (Worker).
  URL e anon key di Supabase arrivano dalle stesse `VITE_*` del frontend (scritte nel bundle del Worker).
- **Protocollo**: `worker/mcp/protocollo.ts`, MCP «streamable HTTP» senza sessioni né SSE: un POST, una risposta
  JSON (notifiche → 202). Versioni 2025-06-18, 2025-03-26, 2024-11-05. Nessuna libreria MCP.
- **Strumenti**: `worker/mcp/strumenti.ts` — `elenca_tipologie`, `elenca_contenuti`, `leggi_contenuto`,
  `crea_contenuto`, `aggiorna_contenuto` e, solo per il team, `elenca_clienti`. Gli account del team passano
  `cliente` (nome, email o id; con omonimi l'errore elenca i candidati) a elenca/crea/tipologie; leggi e aggiorna
  lavorano per id. Agli account cliente lo schema non mostra né `cliente` né `elenca_clienti`. Schemi Zod → JSON Schema (`z.toJSONSchema`), stesse regole del form
  (`STATO_CONTENUTO_KEYS`, `STATI_PROGRAMMAZIONE`, `MAX_RIFERIMENTI` importati da `features/contenuti`).
  Tipologia per nome o id; senza giorno niente ora; cambio di fase → in coda alla colonna come nell'app.
- **Strumenti delle storie** (30/11/2026): `worker/mcp/storie.ts` — `elenca_piani_stories`, `leggi_piano_stories`
  (senza id: l'ultimo pronto; le storie numerate da 1 con le parti tra [parentesi] da completare e l'avviso se il piano è
  già nel calendario), `aggiorna_storia_piano` (giorno + numero, solo i campi da cambiare, `fonte` = da dove viene il fatto),
  `aggiorna_giorno_piano` (titolo, per, fine, reel, dopo), `porta_piano_nel_calendario` (come «Porta nel calendario»
  dell'app: upsert su piano + giorno), `elenca_calendario_stories`, `leggi_giorno_calendario`, `aggiorna_storia_calendario`,
  `aggiorna_giorno_calendario` (data, stato, note, titolo, per, fine, reel, dopo). Tutto passa da `pulisciPiano` /
  `pulisciGiorno` (`_shared/stories/forma.ts`, import relativo: il tsconfig del Worker non ha l'alias). Il piano si salva solo
  se `updated_at` è quello letto (se no «rileggilo»). Il trigger `piano_stories_solo_nome` (migrazione 95) lascia cambiare dal
  browser `nome` e `contenuto`, il contenuto solo con `stato = pronto`. Le istruzioni del server dicono a Claude di completare le
  [parentesi] solo con fatti veri, chiedendoli al cliente, e di non cambiare ordine, pilastri e segnali.
  Le parti comuni (contesto, errori, `clientePer`, `strumento`) stanno in `worker/mcp/comune.ts`.
- **Accesso**: il token è un JWT di Supabase Auth (ES256) verificato con `auth.getClaims` (JWKS) + `iss`;
  il server lo usa così com'è, quindi vale la RLS di `contenuti`/`tipologie_contenuto`. Ruolo `cliente` → il suo
  Workflow (`clienteFisso`); ruoli del team (admin, staff, staff_fatture) → tutti, `creato_da` = chi è collegato.
  Le tipologie offerte sono sempre le predefinite più quelle del cliente scelto.
  Nota: i token OAuth di Supabase hanno gli stessi permessi di una sessione normale (niente scope personalizzati);
  li tiene solo il client MCP (Claude), che li usa solo verso `/mcp`.
- **Frontend**: `features/claude` — `/oauth/consent` (fuori dalle shell, `ProtectedRoute` che ora riporta anche la
  query dopo il login; testi diversi per il team) e «Collega Claude» in `/area/claude` (cliente) e `/claude` (team) (indirizzo da copiare, istruzioni per claude.ai e
  Claude Code, collegamenti attivi con «Scollega» via `auth.oauth.listGrants/revokeGrant`).

## La CLI di Los-editors (03/12/2026)

Per chi ha Los-editors aperto (oggi solo «Wesley ME») «Collega Claude» non mostra più questo connettore ma il collegamento
della CLI `los` (repository los-video): un'app OAuth fissa (`d6bd5455-…`, migrazioni 131–132) il cui token usa questo stesso
server (`los workflow <strumento> --dati '<json>'`). Gli strumenti restano solo qui. Vedi docs/edge-functions.md, `los-editors`.

## Cosa può toccare un'app collegata (30/11/2026)

Richiesta di Wesley: Claude deve vedere e gestire solo Workflow e storie, mai altri dati del sito o di altri clienti.
Il token OAuth ha di suo gli stessi permessi di una sessione; lo si limita riconoscendolo dal claim `client_id`
(le sessioni del sito non ce l'hanno). Migrazione `20261130000102_app_esterne_solo_workflow.sql`:

- **API** (`pgrst.db_pre_request` = `controlli.app_collegate()`): con un token di un'app l'API risponde solo su
  `contenuti`, `tipologie_contenuto`, `piano_stories`, `storie_calendario` e `user_roles`; ogni altra tabella, vista
  e funzione `/rpc/…` dà 403 «Questa app può usare solo il Workflow e le storie». Le tabelle nuove sono chiuse da sole.
- **Tabelle**: policy RESTRICTIVE «app collegate: niente» su tutte le altre tabelle di `public` (chiude anche gli
  agganci tipo `contenuti?select=*,clienti(*)`); sulle quattro del Workflow le app non cancellano; su `user_roles`
  leggono solo la propria riga e i clienti e non scrivono. **Tabella nuova**: aggiungere la stessa policy
  (`using (not (select private.da_app_esterna()))`) se può essere agganciata da una delle quattro.
- **File**: policy RESTRICTIVE su `storage.objects`, nessun file.
- **Edge Function**: `chiamante()` in `_shared/supabase.ts` rifiuta i token con `client_id` (401): niente Aura,
  niente funzioni del team.
- Il server MCP è il solo ingresso pensato per le app; un cliente vede comunque solo il suo Workflow (RLS), il team
  tutti i Workflow (scelta del 13/11/2026).

## Impostazioni di Supabase (dashboard)

Authentication → **OAuth Server**: abilitato, *Authorization Path* `/oauth/consent`, **Allow Dynamic OAuth Apps**
attivo. Authentication → URL Configuration: *Site URL* `https://upscales.wesleycaicedo.com` (la pagina di consenso
è Site URL + path). Le app registrate da Claude si vedono in Authentication → OAuth Apps.

## Provare

- Senza token: `curl -i -X POST https://upscales.wesleycaicedo.com/mcp` → 401 con `WWW-Authenticate: Bearer resource_metadata=…`.
- Metadati: `https://upscales.wesleycaicedo.com/.well-known/oauth-protected-resource/mcp`.
- Server OAuth: `https://tcvftvvbheacsjbadtfg.supabase.co/.well-known/oauth-authorization-server/auth/v1`.
- Claude Code: `claude mcp add --transport http workflow-wesley https://upscales.wesleycaicedo.com/mcp`, poi `/mcp`.
