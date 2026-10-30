'use strict';
// Sette e mezzo: da 1 a 5 giocatori contro il banco (gestito dal server). Partita da 8 mani.
const { newDeck, range } = require('./common');
const val = c => (c.v >= 8 ? 0.5 : c.v);
const tot = a => a.reduce((s, c) => s + val(c), 0);
const fmt = x => (x < 1 ? '½' : x % 1 ? `${Math.floor(x)}½` : String(x));
const BANK_STOP = 5.5;

class SetteMezzo {
  constructor(names) {
    this.names = names; this.n = names.length;
    this.hands = 8; this.hn = 0; this.wins = Array(this.n).fill(0); this.bankWins = 0;
    this.over = false; this.wait = 0;
    this.newHand();
  }
  newHand() {
    this.hn++;
    this.deck = newDeck();
    this.c = range(this.n).map(() => [this.deck.shift()]);
    this.bank = [];
    this.status = Array(this.n).fill('play');
    this.first = (this.hn - 1) % this.n;
    this.turn = this.first; this.played = 0;
    this.phase = 'play'; this.summary = null; this.result = null;
    this.msg = { t: `Mano ${this.hn} di ${this.hands}: tocca a ${this.names[this.turn]}.` };
  }
  act(p, a) {
    if (this.over || this.wait) throw new Error('Un attimo…');
    if (p !== this.turn || this.phase !== 'play') throw new Error('Non è il tuo turno');
    const N = this.names[p];
    if (a.type === 'hit') {
      const c = this.deck.shift(); this.c[p].push(c);
      const t = tot(this.c[p]);
      if (t > 7.5) { this.status[p] = 'bust'; this.msg = { t: `${N} pesca e sballa con ${fmt(t)}!`, cards: [c] }; return this.next(); }
      if (t === 7.5) { this.status[p] = 'stand'; this.msg = { t: `${N} fa sette e mezzo!`, cards: [c], b: true }; return this.next(); }
      this.msg = { t: `${N} pesca: ha ${fmt(t)}.`, cards: [c] };
      return;
    }
    if (a.type === 'stand') { this.status[p] = 'stand'; this.msg = { t: `${N} sta con ${fmt(tot(this.c[p]))}.` }; return this.next(); }
    throw new Error('Azione non valida');
  }
  next() {
    this.played++;
    if (this.played < this.n) { this.turn = (this.first + this.played) % this.n; return; }
    this.turn = -1; this.phase = 'bank';
    if (this.status.every(s => s === 'bust')) return this.resolve();
    this.wait = 900;
  }
  advance() {
    this.wait = 0;
    if (this.phase === 'bank') {
      const c = this.deck.shift(); this.bank.push(c);
      const b = tot(this.bank);
      this.msg = { t: `Il banco pesca: ${fmt(b)}.`, cards: [c] };
      if (b >= BANK_STOP) return this.resolve();
      this.wait = 900; return;
    }
    if (this.phase === 'handEnd') {
      if (this.hn >= this.hands) return this.finish();
      this.newHand();
    }
  }
  resolve() {
    const b = tot(this.bank), bust = b > 7.5;
    this.result = range(this.n).map(p => {
      const t = tot(this.c[p]);
      const win = this.status[p] !== 'bust' && (bust || t > b);
      if (win) this.wins[p]++; else this.bankWins++;
      return win;
    });
    const rows = range(this.n).map(p => ({ cells: [this.names[p], fmt(tot(this.c[p])), this.status[p] === 'bust' ? 'Sballato' : this.result[p] ? 'Vinto' : 'Perso'], win: this.result[p] }));
    rows.push({ cells: ['Banco', this.bank.length ? fmt(b) : '–', bust ? 'Sballato' : ''], tot: true });
    this.summary = { title: `Mano ${this.hn} di ${this.hands}`, head: ['', 'Punti', 'Esito'], rows, note: '' };
    this.msg = { t: bust ? `Il banco sballa con ${fmt(b)}!` : `Il banco sta con ${this.bank.length ? fmt(b) : '–'}.` };
    this.phase = 'handEnd'; this.wait = 5000;
  }
  finish() {
    this.over = true; this.turn = -1;
    const max = Math.max(...this.wins);
    const top = range(this.n).filter(p => this.wins[p] === max);
    this.winners = max > 0 && (this.n === 1 ? max > this.bankWins : top.length === 1) ? top : [];
    const rows = range(this.n).sort((a, b) => this.wins[b] - this.wins[a]).map(p => ({ cells: [this.names[p], this.wins[p]], win: this.winners.includes(p) }));
    this.summary = {
      title: this.winners.length ? (this.n === 1 ? 'Hai battuto il banco' : `Vince ${this.names[this.winners[0]]}`) : (this.n === 1 ? 'Vince il banco' : 'Pareggio'),
      head: ['Giocatore', 'Mani vinte'], rows, note: `Su ${this.hands} mani.`,
    };
    this.msg = { t: 'Partita finita.' };
  }
  view(seat) {
    const my = this.turn === seat && !this.wait && !this.over && this.phase === 'play';
    return {
      game: 'settemezzo', n: this.n, phase: this.phase, turn: this.turn, wait: !!this.wait, hn: this.hn, hands: this.hands,
      hand: this.c[seat] || [], bank: this.bank, bankTot: tot(this.bank),
      players: this.names.map((_, p) => ({ cards: this.c[p], total: tot(this.c[p]), status: this.status[p], wins: this.wins[p] })),
      actions: my ? { type: 'sette' } : null,
      msg: this.msg, summary: this.summary, over: this.over, winners: this.winners || null,
    };
  }
  bot(p) { return { type: tot(this.c[p]) < 5.5 ? 'hit' : 'stand' }; }
}
module.exports = SetteMezzo;
