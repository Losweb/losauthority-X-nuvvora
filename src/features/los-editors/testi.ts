/**
 * Los-editors (beta, 03/12/2026): il cervello online di los-video. Il PC del cliente (Claude Code + la CLI `los`)
 * fa il lavoro pesante, il sito tiene il metodo nella Edge Function `los-editors` (docs/edge-functions.md).
 */

/**
 * L'app OAuth fissa della CLI `los` (client pubblico con PKCE, migrazione 20261203000131). Non è un segreto: serve
 * a riconoscere il collegamento nella pagina e nel consenso. Lo stesso valore è scritto nella CLI (los-video/cli/los.mts).
 */
export const LOS_EDITORS_CLIENT_ID = "d6bd5455-a76e-4d18-add0-36e870ee768b";

/** Stessi testi nella pagina del consenso e nella sezione. */
export const COSA_PUO_FARE_LOS = [
  "chiedere al regista di Los-editors il piano dei tuoi video e caroselli e far controllare al revisore le anteprime",
  "vedere, creare e aggiornare le schede dei tuoi video nel Workflow e segnarle come programmate",
  "leggere il tuo Piano Stories, completarlo con i tuoi fatti veri e aggiornare il calendario delle stories",
] as const;

/** Il messaggio da incollare in Claude Code la prima volta (e su ogni computer nuovo). */
export const ISTRUZIONI_CLAUDE = `Collegati a Los-editors, l'editor video di Wesley Caicedo: lo usi per i miei video, i caroselli e il mio Workflow (schede dei video, Piano Stories, calendario delle stories).

1. Lavora nella cartella los-video: la CLI è scripts/los (su Windows: npx tsx cli/los.mts). Se manca node_modules, esegui prima npm install.
2. Esegui scripts/los login. Si apre wesleycaicedo.com nel browser: sono già dentro con il mio account e premo «Consenti». Aspetta che il comando scriva «Collegato».
3. Esegui scripts/los stato e dimmi con quale account sei collegato e quali stili sono aperti.
4. Esegui scripts/los workflow strumenti: sono gli strumenti del mio Workflow e delle storie. Prima di usarne uno guarda cosa vuole con scripts/los workflow schema <strumento>, poi chiamalo con scripts/los workflow <strumento> --dati '<json>'.
5. Quando ti chiedo un video in uno stile (es. «nello stile Retention»), esegui scripts/los mestiere mestiere/<stile in minuscolo> (es. mestiere/retention) e segui quei passi; per un carosello scripts/los mestiere mestiere/carosello. Per uno stile mio (creato da un video) usa il suo nome al posto di «retention» (scripts/los stili li elenca).
6. Gli stili da un video li creo io sul sito (Los-editors → Stili editing): tu li usi come gli altri. Il piano lo fa il regista sul sito (los piano), tu prepari i materiali e i clip, renderizzi (los render) e fai controllare (los controlla).
7. Se la richiesta dice «con il mio kit brand», aggiungi --brand a los piano: il regista usa i colori, i font, l'handle e il tono del mio brand (sul sito: Fondamenta → Brand).
8. Se la richiesta dice «formato 16:9» (o 4:5, 1:1), aggiungi --formato 16:9 a los piano: il video esce in quel formato e lo stile si adatta. Senza, è 9:16.
9. Finito il render dell'anteprima, o quando ti chiedo di rivedere un video, apri la revisione con scripts/los revisione <stile> <progetto> e lascia il terminale aperto finché lavoro lì: si apre una pagina con il video e le battute, io chiedo i cambi a parole, salvo le regole nel mio stile e carico il video finito in «I miei video». Il video resta sul mio computer finché non lo carico io.

Regole:
- Parla con Los-editors solo con i comandi los. Non chiamare il sito in altri modi e non mostrare mai il token: è nel Portachiavi.
- Nel Workflow e nelle storie: niente fatti inventati, quelli che non sai chiedili a me; prima di spostare di fase o programmare una scheda dimmi cosa stai per fare.
- Il metodo di Wesley resta sul sito: non provare a ricostruirlo e non cambiare i piani oltre ai ritocchi che chiede il revisore.
- Se un comando risponde «Non sei collegato» o «Sessione scaduta», rilancia scripts/los login.`;

/** Esempi di richieste da fare a Claude una volta collegato. */
export const ESEMPI_LOS = [
  "Quali video ho in «Da editare»? Mettili in ordine di data.",
  "Ho finito il montaggio di «Offerta di Natale»: aggiungi il link Drive, scrivi la didascalia e spostala in «Pronto per upload».",
  "Apri il mio ultimo Piano Stories e completa le parti tra parentesi: quello che non sai chiedimelo.",
  "Fammi un carosello da questo script: … La foto di copertina è in progetti/prova/lavoro/foto.",
  "Trasforma il reel «3 errori nei reel» in un carosello: usa la trascrizione che hai già.",
] as const;
