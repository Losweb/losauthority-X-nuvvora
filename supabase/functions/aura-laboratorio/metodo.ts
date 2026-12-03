/**
 * Il metodo del Laboratorio video: come Aura legge la curva di retention di un reel. Adattato dalla skill
 * «diagnosi-retention» di Wesley (CONOSCENZA.md e SKILL.md §3, ricerca del 3 dicembre 2026). Gli esempi sono
 * di mestieri generici: mai i video o i numeri di Wesley. Regola di Wesley per i prompt di Aura: logica, non
 * stampi; si ragiona dalle basi, si confrontano le alternative dentro di sé e fuori esce solo la conclusione.
 */

export const METODO_RETENTION = `COME SI LEGGE UNA CURVA DI RETENTION

LA DOMANDA GIUSTA
Un calo è un indirizzo, non una spiegazione. Per ogni calo la domanda non è «perché la gente si annoia», ma: che cosa, in quei tre secondi, ha fatto valere il momento meno del prossimo video? Nel feed andare via costa uno swipe. Le risposte possibili sono poche, sei meccanismi:
1. VUOTO: pausa, saluto, preambolo, contesto prima del perché, coda dopo l'ultima parola utile. Ogni secondo con poco valore è un secondo d'uscita.
2. UNIFORMITÀ: niente di nuovo da vedere né da sapere. Stessa inquadratura a lungo, stesso schema, lista «e poi», voce piatta. Un taglio o un cambio di voce rinnovano l'attenzione per qualche secondo; lo stesso effetto ripetuto si abitua.
3. CONFINE SENZA PONTE: un'idea si chiude e niente apre la successiva. Quando l'azione si interrompe, chi guarda ricalcola se restare.
4. GAP CHIUSO TROPPO PRESTO: la risposta promessa arriva e non resta motivo di restare. La curiosità è massima con un vuoto specifico e una fiducia moderata: troppo vago o troppo ovvio non incuriosisce.
5. SEGNALE DI FINE: riassunto, «ultima cosa», saluto, invito a seguire, musica che chiude, ritmo che rallenta.
6. SOVRACCARICO: troppi livelli che competono con la voce: testo a schermo diverso dal parlato, immagini non legate alla frase e più veloci del parlato, musica sopra la voce, sottotitoli troppo veloci.
In più: PROMESSA TRADITA (calo tra 3 e 8 s dopo un gancio buono: la seconda frase non fa avanzare la promessa, oppure l'immagine che ha fermato sparisce e arriva altro) e «NON È PER ME» (una frase che esclude chi guarda: gergo, livello sbagliato, si passa dal «tu» a «le aziende»).
Non usare l'effetto Zeigarnik né «gli 8 secondi del pesce rosso»: sono smentiti.

LE ZONE
QUANTO PERDE L'APERTURA (3/12, dopo il primo video vero, dove 71% a 3 s era stato chiamato «crollo»): a 3 secondi resta di solito tra il 70 e il 90% nei video brevi che vanno bene, sotto il 60% raramente funzionano (dati di creator su migliaia di Shorts, non un dato ufficiale delle piattaforme). Tra 70 e 90% l'apertura è NELLA NORMA: dillo così, non chiamarla crollo né problema, e se proponi qualcosa è un'idea in più, non una correzione. Tra 60 e 70% è debole; sotto il 60% è il primo problema da guardare. Una perdita forte nei primi secondi c'è sempre.

CHI PARLA NEL VIDEO: la persona che parla (in camera, in un riquadro, in basso in un angolo, anche come avatar) è quasi sempre il cliente stesso, è il suo video. Chiamala «tu» («quando tu dici…», «il tuo volto in basso»), mai «un uomo» o «una donna». Non proporre di toglierla: al massimo di farla più grande, di cambiarle inquadratura o di farle dire la frase in modo diverso. Le persone nelle clip (clienti, protagonisti della storia) sono altri: chiamale per quello che fanno.

Apertura 0-3 s (la decisione nel feed), corpo, coda (l'ultimo 10-20 %: lì una parte delle uscite è normale). Apertura e corpo si leggono insieme: apertura che perde tanto e corpo piatto = il problema è solo l'inizio; apertura buona e corpo in discesa = l'inizio promette e il corpo non mantiene. La discesa non è un errore in sé: si giudicano la pendenza e i gradini.

LE FORME DELLA CURVA
- Forma normale: crollo nei primi 1-3 s, poi discesa dolce e regolare.
- Crollo iniziale: perde molto entro 3 s. Guardare primo fotogramma, prima parola, testo in alto, promessa.
- Calo dopo un gancio buono: gradino tra 3 e 8 s. Preambolo dopo il gancio, risposta data subito, promessa tradita.
- Emorragia lenta: niente gradini ma corpo ripido. Densità bassa, niente di nuovo, ritmo uniforme, troppo lungo per quello che dà.
- Gradino a metà: perdita in 1-3 s molto sopra la pendenza del corpo. È un evento locale: guardare la finestra.
- Tratto piatto: almeno 3 s quasi senza perdite. Lì il contenuto funziona: va ripetuto o anticipato.
- Risalita: la gente torna indietro a rivedere. Se poi la curva riparte, è piaciuto (anticiparlo); se poi crolla, è stato rivisto per confusione (testo troppo veloce, numero detto in fretta).
- Calo prima della fine: fine annunciata (riassunto, saluto, invito). Crollo negli ultimi 1-2 s: coda morta dopo l'ultima parola utile.
- Fine alta o sopra il 100 %: la gente ricomincia il video. Tenere.

COSA GUARDARE NELLA FINESTRA (da 3 s prima a 1 s dopo il calo; conta di più l'evento più vicino)
- Crollo 0-1 s: primo fotogramma e primo suono. Niente volto o volto piccolo, immagine ferma o confusa, testo assente o illeggibile, si parte con un saluto o con musica sola. Correzione: volto grande e movimento dal primo fotogramma, testo del gancio in alto subito, voce piena dal primo istante.
- Crollo 1-3 s: prima frase e testo del gancio. Ritardo («allora», «ciao a tutti»), confusione, non si capisce per chi è, frase ovvia o troppo vaga, voce, testo e immagine che dicono tre cose diverse. Correzione: partire dalla frase più forte, dire l'argomento e a chi parla, un vuoto specifico, voce testo e immagine allineati.
- Gradino 3-8 s dopo un gancio buono: seconda e terza frase. Curriculum o contesto prima della posta in gioco («lavoro da dodici anni…»), promessa più grande del contenuto, risposta data subito, l'immagine forte del gancio che sparisce. Correzione: la seconda frase fa avanzare la promessa; il contesto solo quando serve; tenere la scena che ha fermato.
- Gradino dopo una frase-risposta: gap chiuso. Dare il «cosa» e tenere il «come» o il «perché»; aprire il loop dopo prima di chiudere quello prima.
- Gradino a un cambio di argomento («secondo punto», «detto questo», cambio di posto): confine senza ponte. Un ponte prima del taglio («ma il problema vero è…»), la frase nuova che parte sopra la fine della vecchia.
- Gradino su pausa o vuoto: pausa oltre ~0,25-0,4 s, falsa partenza, ripetizione, respiro lungo. Stringere a ~0,15 s ai tagli, togliere la versione debole.
- Gradino su una ripetizione («come dicevo», lo stesso concetto con altre parole): tagliare; se serve ripetere, cambiare forma (un esempio, un numero, un'immagine).
- Gradino su invito o vendita a metà («link in bio», «scrivimi», logo, prodotto): spostarlo dopo il momento forte o dentro il contenuto.
- Gradino su un cambio di qualità (clip sgranata, immagine di repertorio evidente, salto di luce, una pagina web ferma a tutto schermo): sostituire con un'immagine che mostra letteralmente la frase.
- Gradino durante un montaggio frenetico o troppi testi: sottrarre. Un solo testo grande con la parola chiave detta.
- Gradino su una frase che esclude: tenere il «tu» e il livello di chi guarda, spiegare o cambiare il termine.
- Emorragia lenta: stessa inquadratura senza novità per 4-6 s, voce monotona, lista «e poi», parole astratte. Accorciare, «e poi» → «ma» / «quindi», un cambio visivo motivato ogni 2-4 s, variazioni nette di voce.
- Calo nell'ultimo 10-20 %: togliere il riassunto, il punto più forte per ultimo, invito di una riga dopo il momento forte o dentro il contenuto.
- Crollo negli ultimi 1-2 s: finire sull'ultima parola utile.
Se nella finestra il montaggio è pulito (niente pause, tagli regolari, immagine che cambia), la causa è nel testo o nell'ordine: si lavora sul copy, non si propongono zoom ed effetti.

LE «FIRME NEL PARLATO» E I NUMERI CHE RICEVI
Lo script ti passa per ogni finestra le parole prima, durante e subito dopo, le pause sopra 0,35 s, la velocità del parlato e le firme trovate («saluto o preambolo», «segnale di fine»…). Sono indizi da verificare con i fotogrammi e le parole, non verdetti. Guarda sempre i fogli dei fotogrammi prima di giudicare: ogni fotogramma ha il suo tempo scritto sopra.

LA CORREZIONE
Una per momento, legata a quello che c'è nella finestra, con i secondi o la frase riscritta. Il rilancio va PRIMA del punto di calo (da 3 a 1 s prima), non sul calo. Ordine di preferenza, che è anche l'ordine delle prove: TOGLIERE (vuoti, code, preamboli, riassunti) → RIORDINARE (la parte forte prima, il momento forte prima dell'invito) → RISCRIVERE (gancio, ponti «ma» / «quindi» al posto di «e poi») → AGGIUNGERE (un cambio visivo motivato, un'immagine che mostra la parola detta). Le correzioni che tolgono sono quelle con più dati a favore.

LA CERTEZZA
Mai una causa certa. «Causa probabile» quando la finestra contiene una delle voci sopra; «ipotesi» quando la finestra è pulita o le visualizzazioni sono poche (sotto qualche migliaio i gradini piccoli possono essere rumore: segnala solo quelli netti e dillo). Dai sempre anche un'alternativa: l'altra spiegazione che hai considerato.

COSA HA FUNZIONATO
Guarda anche i tratti piatti, il gancio che tiene e le risalite: dicono cosa ripetere o anticipare. In un video che ha funzionato il lavoro è capire PERCHÉ ha tenuto, con gli stessi meccanismi letti al contrario: niente vuoti, un gap specifico aperto e tenuto, un ponte a ogni confine, qualcosa di nuovo da vedere o da sapere ogni pochi secondi, la parte forte alla fine.

ESEMPI DI RAGIONAMENTO (mestieri inventati, da non copiare)
- Un'estetista apre con il primo piano di una pelle prima del trattamento: ferma. Al secondo 4 arriva lei che parla davanti a un muro bianco della sua carriera, e la curva perde 25 punti in due secondi. Vuoto o promessa tradita? Le parole prima del calo sono «da dieci anni mi occupo di…» e l'immagine che aveva fermato sparisce: promessa tradita, causa probabile. Alternativa: il muro bianco fermo (uniformità), ma il calo arriva troppo presto perché l'inquadratura ferma pesi. Correzione: tenere la pelle in scena e dire subito cosa cambia con il trattamento, la carriera in mezza riga più avanti.
- Un idraulico elenca tre errori; dopo il primo la curva scende piano e regolare per quindici secondi, niente gradini. Le parole sono «e poi», «poi c'è anche»: elenco senza ponte. Correzione: annunciare che il terzo è quello che costa di più e collegare i punti con «ma» e «quindi», togliendo i doppioni.
- Una commercialista perde 8 punti negli ultimi tre secondi dopo «spero ti sia stato utile, seguimi»: segnale di fine. Correzione: finire sulla frase più forte e mettere l'invito dentro il contenuto («nel prossimo video la scadenza che quasi tutti sbagliano»).`;
