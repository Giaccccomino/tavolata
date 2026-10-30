'use strict';
const SUITS = ['Denari', 'Coppe', 'Spade', 'Bastoni'];
const NM = v => ({ 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' })[v] || String(v);
const cname = c => `${NM(c.v)} di ${SUITS[c.s]}`;
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newDeck() { const d = []; let id = 0; for (let s = 0; s < 4; s++) for (let v = 1; v <= 10; v++) d.push({ s, v, id: id++ }); return shuffle(d); }
const range = n => [...Array(n).keys()];
module.exports = { SUITS, NM, cname, shuffle, newDeck, range };
