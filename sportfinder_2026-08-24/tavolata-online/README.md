# Tavolata — giochi di carte italiani online

Briscola (a 2, 3, 4 in coppia e **5 chiamata**), Scopa (a 2, 3, 4 in coppia), Rubamazzo (da 2 a 5) e Sette e mezzo (da 1 a 5 contro il banco).
Partite in tempo reale con gli amici tramite link d'invito, tavoli pubblici, bot che riempiono i posti liberi e banner pubblicitari Google AdSense.

**Nessuna dipendenza da installare**: serve solo Node.js 18 o successivo (anche il WebSocket è scritto a mano in `server/ws.js`).

## Provarlo sul tuo computer

```bash
node server/index.js
# apri http://localhost:3000 (anche da più schede o dal telefono sulla stessa rete Wi-Fi)
npm test   # simula 6.400 partite tra bot per controllare le regole
```

## Come è fatto

```
server/
  index.js        server HTTP: file statici, /config.js, /ads.txt, /health
  ws.js           WebSocket minimale (RFC 6455)
  rooms.js        tavoli, codici invito, riconnessione, bot, anti-flood
  games/          motori di gioco (briscola, scopa, rubamazzo, settemezzo)
public/
  index.html, style.css, app.js   sito (home, sala d'attesa, partita)
  privacy.html                     informativa privacy da completare
test/sim.js       test automatico
```

- Il server decide tutto: ogni giocatore riceve solo le **sue** carte, quindi non si può barare guardando il codice della pagina.
- Se un giocatore perde la connessione ha 20 secondi per rientrare (basta riaprire il link), poi gioca un bot al suo posto. Quando rientra, riprende il suo posto.
- I tavoli vivono in memoria: un riavvio del server chiude le partite in corso. Per un gioco di carte va benissimo e non serve un database.
- Prestazioni misurate: 300 tavoli di briscola a 5 giocati a velocità ×20 (circa 6.000 tavoli reali) usano circa il 30% di un core e 115 MB di RAM. Il server più piccolo regge quindi migliaia di giocatori contemporaneamente.

## Mettere il sito online (consigliato: Render)

1. Crea un repository GitHub e carica questa cartella.
2. Su render.com fai **New → Blueprint**, scegli il repository e il file `render.yaml` crea tutto da solo (piano Starter, server a Francoforte).
3. In **Settings → Custom domain** aggiungi il tuo dominio (es. `tavolata.it`) e copia i record DNS che Render ti indica presso il registrar. L'HTTPS è automatico.

In alternativa, su una VPS (Hetzner, OVH…) con Docker:

```bash
docker build -t tavolata . && docker run -d --restart=always -p 3000:3000 --env-file .env tavolata
```

Davanti metti Caddy per l'HTTPS automatico (`tavolata.it { reverse_proxy localhost:3000 }`).

## Attivare la pubblicità (Google AdSense)

1. Con il sito già online sul tuo dominio, iscriviti ad AdSense e aggiungi il dominio. Google chiede di verificare il sito: il codice AdSense viene caricato automaticamente appena imposti `ADSENSE_CLIENT`.
2. Imposta le variabili d'ambiente `ADSENSE_CLIENT=ca-pub-…`. Il file `/ads.txt` viene generato da solo.
3. Dopo l'approvazione crea 3 unità pubblicitarie "display" e metti i loro ID in `AD_SLOT_HOME`, `AD_SLOT_LOBBY` e `AD_SLOT_GAME`. Gli spazi sono in home, nella sala d'attesa e un banner 320×50 sotto il tavolo di gioco. Finché non li imposti vedi dei riquadri "Spazio pubblicitario".
4. **Obbligatorio in Europa**: in AdSense vai su *Privacy e messaggi → GDPR* e attiva il banner di consenso di Google (gratuito e certificato). Poi completa `public/privacy.html` con i tuoi dati.

Niente scommesse né premi in denaro: in Italia il gioco a vincita richiede una concessione ADM. Tavolata resta gratuito e di solo intrattenimento.

## Costi annuali stimati (prezzi verificati a ottobre 2026)

| Voce | Lancio (consigliato) | Risparmio | Crescita |
|---|---|---|---|
| Server | Render Starter, 7 $/mese ≈ 78 € | VPS Hetzner ≈ 4–5 €/mese ≈ 55 € | Render Standard, 25 $/mese ≈ 280 € |
| Dominio .it | 7–16 € | 7–16 € | 7–16 € |
| HTTPS, DNS (Cloudflare/Render) | 0 € | 0 € | 0 € |
| Banner consenso cookie (Google) | 0 € | 0 € | 0 € |
| **Totale** | **≈ 85–95 €/anno** | **≈ 60–70 €/anno** | **≈ 290–300 €/anno** |

I prezzi in dollari sono convertiti a circa 0,92 €/$ e sono IVA esclusa dove il fornitore la aggiunge. La soluzione Risparmio richiede di saper gestire un server Linux. Il passaggio a Crescita serve solo con migliaia di giocatori contemporanei.

**Quando si ripaga**: il guadagno AdSense dipende dall'RPM, cioè quanto rendono 1.000 visualizzazioni, che varia molto per paese e periodo. Per esempio, con un RPM ipotetico di 2 € servono circa 45.000 pagine viste l'anno (circa 125 al giorno) per coprire i 90 € del piano Lancio.

## Idee per i prossimi passi

- Tressette e Scopone scientifico (stessa struttura: un file in `server/games/`).
- Abbonamento "senza pubblicità" o mazzi e tavoli a tema come acquisti estetici.
- Classifiche e account (servirebbe un database: Render Postgres o SQLite).
