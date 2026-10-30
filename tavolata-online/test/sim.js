'use strict';
// Simula migliaia di partite tra bot per ogni gioco e numero di giocatori.
const GAMES = require('../server/games');
const assert = require('assert');

function count(e) {
  const g = e.constructor.name;
  if (g === 'Briscola') return e.h.flat().length + e.deck.length + e.trick.length + e.taken;
  if (g === 'Scopa') return e.h.flat().length + e.deck.length + e.table.length + e.cap.flat().length;
  if (g === 'Rubamazzo') return e.h.flat().length + e.deck.length + e.table.length + e.pile.flat().length;
  return null;
}

let total = 0;
for (const [key, G] of Object.entries(GAMES)) {
  for (let n = G.min; n <= G.max; n++) {
    const names = Array.from({ length: n }, (_, i) => 'P' + i);
    const wins = Array(n).fill(0); let draws = 0, steps = 0, callerMade = 0;
    const N = 400;
    for (let g = 0; g < N; g++) {
      const e = new G.E(names);
      let guard = 0;
      const played = new Set();
      while (!e.over) {
        if (++guard > 20000) throw new Error(`${key}/${n}: loop`);
        if (e.wait) { e.advance(); continue; }
        const t = e.turn;
        assert(t >= 0 && t < n, `${key}/${n}: turno non valido ${t}`);
        const v = e.view(t);
        assert(v.actions, `${key}/${n}: nessuna azione per il turno`);
        // nessuna carta altrui nella vista
        for (let q = 0; q < n; q++) if (q !== t) assert(!JSON.stringify(v.players[q]).includes('"hand"'));
        e.act(t, e.bot(t)); steps++;
        const c = count(e);
        if (c !== null) assert.strictEqual(c, n === 3 && key === 'briscola' ? 39 : 40, `${key}/${n}: carte perse (${c})`);
      }
      if (e.winners && e.winners.length) e.winners.forEach(w => wins[w]++); else draws++;
      if (key === 'briscola' && n === 5 && e.winners.includes(e.caller)) callerMade++;
      // la vista di fine partita deve avere il riepilogo
      assert(e.view(0).summary, `${key}/${n}: manca riepilogo`);
    }
    total += N;
    console.log(`${key.padEnd(10)} n=${n}  ok  vittorie=${wins.join('/')} pari=${draws}${key === 'briscola' && n === 5 ? `  chiamante vince ${Math.round(callerMade / N * 100)}%` : ''}`);
  }
}
console.log(`\nTutto ok: ${total} partite simulate.`);
