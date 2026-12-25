// 対局の進行。状態 s はすべて素のJSONなので、そのまま保存・再開できる。
(() => {
const MJ = globalThis.MJ;
const { countsOf, shanten, waits, evaluate, payments } = MJ;
const LAST = { one: 1, east: 4, south: 8 };

class Game {
  constructor(cfg) {
    if (cfg.saved) { this.s = cfg.saved; return; }
    this.s = { length: cfg.length || 'east', levels: cfg.levels || [null, 1, 1, 1], rng: (cfg.seed ?? Math.random() * 2 ** 32) >>> 0,
      round: 0, honba: 0, sticks: 0, scores: [25000, 25000, 25000, 25000], phase: 'idle' };
    this.startRound();
  }
  rand() { // mulberry32
    let t = this.s.rng = this.s.rng + 0x6D2B79F5 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  get dealer() { return this.s.round % 4; }
  get roundWind() { return 27 + (this.s.round >> 2); }
  seatWind(p) { return 27 + (p - this.dealer + 4) % 4; }
  get remaining() { return 122 - this.s.pos - this.s.kans; }
  get doraInd() { return Array.from({ length: 1 + this.s.kans }, (_, i) => this.s.wall[126 + i] >> 2); }
  get uraInd() { return Array.from({ length: 1 + this.s.kans }, (_, i) => this.s.wall[131 + i] >> 2); }
  roundName() { return '東南'[this.s.round >> 2] + '一二三四'[this.s.round % 4] + '局'; }

  startRound() {
    const s = this.s, w = Array.from({ length: 136 }, (_, i) => i);
    for (let i = 135; i > 0; i--) { const j = this.rand() * (i + 1) | 0; [w[i], w[j]] = [w[j], w[i]]; }
    s.wall = w; s.pos = 52; s.kans = 0; s.called = false; s.result = null; s.calls = null; s.last = null;
    s.players = [0, 1, 2, 3].map(p => ({ hand: w.slice(p * 13, p * 13 + 13).sort((a, b) => a - b), melds: [], river: [], riichi: false, double: false, ippatsu: false, tempF: false, riichiF: false, passed: [], turns: 0 }));
    this.draw(this.dealer);
  }
  draw(p, rinshan = false) {
    const s = this.s, pl = s.players[p];
    if (!rinshan && this.remaining <= 0) return this.exhaust();
    const t = rinshan ? s.wall[121 + s.kans] : s.wall[s.pos++]; // 嶺上牌は122..125
    pl.hand.push(t); pl.tempF = false;
    Object.assign(s, { turn: p, phase: 'turn', drawn: t, rinshan, ban: [] });
  }
  counts(p) { return countsOf(this.s.players[p].hand); }
  closed(p) { return this.s.players[p].melds.every(m => m.type === 'ankan'); }
  // 13枚のときの待ち
  waits(p) { return waits(this.counts(p), this.s.players[p].melds); }
  furiten(p, w = this.waits(p)) {
    const pl = this.s.players[p];
    return pl.tempF || pl.riichiF || pl.river.some(r => w.includes(r.id >> 2));
  }
  // p から見えている牌の枚数（自分の手・全員の河・鳴き・ドラ表示牌）
  visible(p) {
    const v = this.counts(p);
    for (const q of this.s.players) {
      for (const r of q.river) if (!r.taken) v[r.id >> 2]++;
      for (const m of q.melds) for (const t of m.tiles) v[t >> 2]++;
    }
    for (const k of this.doraInd) v[k]++;
    return v;
  }
  evalWin(p, tile, tsumo, chankan = false) {
    const s = this.s, pl = s.players[p], c = this.counts(p);
    if (!tsumo) c[tile >> 2]++;
    return evaluate({ counts: c, melds: pl.melds, win: tile >> 2, tsumo, seat: this.seatWind(p), round: this.roundWind,
      riichi: pl.riichi, double: pl.double, ippatsu: pl.ippatsu, last: this.remaining === 0, rinshan: tsumo && s.rinshan, chankan,
      first: tsumo && !s.called && pl.turns === 0, dora: this.doraInd, ura: this.uraInd });
  }
  // ---- 自分の番にできること ----
  turnOptions(p) {
    const s = this.s, pl = s.players[p];
    if (s.phase !== 'turn' || s.turn !== p) return null;
    const c = this.counts(p), n = pl.melds.length, o = { discards: [], riichi: [], kans: [], tsumo: false, noYaku: false };
    if (s.drawn != null && shanten(c, n) < 0) { const r = this.evalWin(p, s.drawn, true); o.tsumo = !!(r && r.base); o.noYaku = !o.tsumo; }
    o.discards = pl.riichi ? [s.drawn] : pl.hand.filter(t => !s.ban.includes(t >> 2));
    if (!pl.riichi && s.drawn != null && this.closed(p) && s.scores[p] >= 1000 && this.remaining >= 4 && shanten(c, n) <= 0)
      o.riichi = pl.hand.filter(t => { c[t >> 2]--; const ok = waits(c, pl.melds).length > 0; c[t >> 2]++; return ok; });
    if (s.drawn != null && this.remaining > 0 && s.kans < 4) {
      for (let k = 0; k < 34; k++) if (c[k] === 4) {
        if (pl.riichi) { // リーチ後は、引いた牌でのカンで待ちが変わらないときだけ
          if (s.drawn >> 2 !== k) continue;
          c[k] = 3; const a = waits(c, pl.melds).join(); c[k] = 0;
          const b = waits(c, [...pl.melds, { tiles: [k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 3] }]).join(); c[k] = 4;
          if (a !== b) continue;
        }
        o.kans.push({ type: 'ankan', k });
      }
      for (const m of pl.melds) if (m.type === 'pon' && c[m.k]) o.kans.push({ type: 'kakan', k: m.k });
    }
    return o;
  }
  // ---- 他家の捨て牌にできること ----
  callOptions(p, tile, from, chankan) {
    const s = this.s, pl = s.players[p], k = tile >> 2, o = { ron: false, pon: null, kan: null, chi: [] };
    const w = this.waits(p);
    if (w.includes(k)) {
      if (this.furiten(p, w)) o.furiten = true;
      else { const r = this.evalWin(p, tile, false, chankan); if (r && r.base) o.ron = true; else o.noYaku = true; }
    }
    if (!chankan && !pl.riichi && this.remaining > 0) {
      const same = pl.hand.filter(t => t >> 2 === k), pick = q => pl.hand.find(t => t >> 2 === q);
      const legal = (use, ban) => pl.hand.some(t => !use.includes(t) && !ban.includes(t >> 2));
      if (same.length >= 2 && legal(same.slice(0, 2), [k])) o.pon = same.slice(0, 2);
      if (same.length === 3 && s.kans < 4) o.kan = same;
      if ((from + 1) % 4 === p && k < 27) for (const d of [-2, -1, 0]) {
        const a = k % 9 + d; if (a < 0 || a > 6) continue;
        const use = [0, 1, 2].map(i => k + d + i).filter(q => q !== k).map(pick);
        if (use.every(t => t != null) && legal(use, this.kuikae(k, d))) o.chi.push({ use, d });
      }
    }
    return o.ron || o.pon || o.kan || o.chi.length ? o : null;
  }
  kuikae(k, d) { const b = [k]; if (d === 0 && k % 9 < 6) b.push(k + 3); if (d === -2 && k % 9 > 2) b.push(k - 3); return b; }

  // ---- 行動 ----
  // {type:'discard'|'riichi', tile} {type:'tsumo'} {type:'kan', kan:{type,k}}
  act(p, a) {
    const s = this.s, pl = s.players[p], o = this.turnOptions(p);
    if (!o) throw Error('not your turn');
    if (a.type === 'tsumo') { if (!o.tsumo) throw Error('no tsumo'); return this.win(p, null, s.drawn); }
    if (a.type === 'kan') {
      if (!o.kans.some(q => q.type === a.kan.type && q.k === a.kan.k)) throw Error('no kan');
      const mine = pl.hand.filter(t => t >> 2 === a.kan.k);
      if (a.kan.type === 'ankan') {
        pl.hand = pl.hand.filter(t => !mine.includes(t));
        pl.melds.push({ type: 'ankan', k: a.kan.k, tiles: mine });
        return this.afterKan(p);
      }
      s.last = { p, id: mine[0], chankan: true };
      return this.openCalls(true);
    }
    const ok = a.type === 'riichi' ? o.riichi : o.discards;
    if (!ok.includes(a.tile)) throw Error('illegal discard');
    pl.ippatsu = false;
    const declare = a.type === 'riichi';
    if (declare) { pl.riichi = true; pl.double = pl.turns === 0 && !s.called; pl.ippatsu = true; }
    pl.hand = pl.hand.filter(t => t !== a.tile).sort((x, y) => x - y);
    pl.river.push({ id: a.tile, riichi: declare, tsumogiri: a.tile === s.drawn, taken: false });
    pl.turns++;
    s.last = { p, id: a.tile, declare };
    s.drawn = null; s.rinshan = false; s.ban = [];
    this.openCalls(false);
  }
  openCalls(chankan) {
    const s = this.s; s.calls = [null, null, null, null]; s.resp = [null, null, null, null];
    for (let p = 0; p < 4; p++) if (p !== s.last.p) {
      const o = this.callOptions(p, s.last.id, s.last.p, chankan);
      if (chankan && o && !o.ron) continue;
      s.calls[p] = o;
    }
    s.phase = 'call';
    if (!s.calls.some(Boolean)) this.resolve();
  }
  // {type:'pass'|'ron'|'pon'|'kan'|'chi', index}
  respond(p, a) {
    const s = this.s, o = s.calls?.[p];
    if (s.phase !== 'call' || !o || s.resp[p]) throw Error('no response expected');
    if (a.type !== 'pass' && !(a.type === 'chi' ? o.chi[a.index || 0] : o[a.type])) throw Error('illegal call');
    s.resp[p] = a;
    if (s.calls.every((c, i) => !c || s.resp[i])) this.resolve();
  }
  resolve() {
    const s = this.s, { p: from, id, declare, chankan } = s.last, k = id >> 2, order = [1, 2, 3].map(i => (from + i) % 4);
    const pick = t => order.find(p => s.resp[p]?.type === t);
    const ron = pick('ron'); // 頭ハネ
    if (ron != null) { if (declare) { s.players[from].riichi = false; } return this.win(ron, from, id, chankan); }
    for (const p of order) if (this.waits(p).includes(k)) { s.players[p].tempF = true; if (s.players[p].riichi) s.players[p].riichiF = true; }
    if (declare) { s.scores[from] -= 1000; s.sticks++; }
    if (!chankan) for (const p of order) if (s.players[p].riichi) s.players[p].passed.push(k);
    const calls = s.calls, resp = s.resp; s.calls = s.resp = null;
    if (chankan) {
      const pl = s.players[from], m = pl.melds.find(m => m.type === 'pon' && m.k === k);
      m.type = 'kakan'; m.tiles.push(id); pl.hand = pl.hand.filter(t => t !== id);
      return this.afterKan(from);
    }
    const who = resp ? order.find(p => /pon|kan/.test(resp[p]?.type)) ?? order.find(p => resp[p]?.type === 'chi') : null;
    if (who == null) return this.draw((from + 1) % 4);
    const a = resp[who], o = calls[who], pl = s.players[who];
    const ch = a.type === 'chi' ? o.chi[a.index || 0] : null, use = ch ? ch.use : o[a.type];
    pl.hand = pl.hand.filter(t => !use.includes(t));
    s.players[from].river.at(-1).taken = true;
    pl.melds.push({ type: a.type === 'kan' ? 'minkan' : a.type, k: ch ? k + ch.d : k, tiles: [...use, id], called: id, from: (from - who + 4) % 4 });
    this.breakFlow();
    if (a.type === 'kan') return this.afterKan(who);
    Object.assign(s, { turn: who, phase: 'turn', drawn: null, rinshan: false, ban: ch ? this.kuikae(k, ch.d) : [k] });
    pl.tempF = false;
  }
  breakFlow() { this.s.called = true; for (const q of this.s.players) q.ippatsu = false; }
  afterKan(p) { this.breakFlow(); this.s.kans++; this.draw(p, true); }

  win(p, from, tile, chankan = false) {
    const s = this.s, r = this.evalWin(p, tile, from == null, chankan);
    const delta = payments(p, from, this.dealer, r.base, s.honba);
    const points = delta[p]; delta[p] += s.sticks * 1000;
    const hand = s.players[p].hand.filter(t => t !== tile).sort((a, b) => a - b);
    this.finish({ type: 'win', winner: p, from, tile, hand, melds: s.players[p].melds, eval: r, limit: MJ.limitName(r), points, delta, sticks: s.sticks, honba: s.honba, ura: s.players[p].riichi ? this.uraInd : [], dora: this.doraInd }, p === this.dealer);
    s.sticks = 0;
  }
  exhaust() {
    const s = this.s, ten = [0, 1, 2, 3].filter(p => this.waits(p).length), delta = [0, 0, 0, 0];
    if (ten.length % 4) for (let p = 0; p < 4; p++) delta[p] = ten.includes(p) ? 3000 / ten.length : -3000 / (4 - ten.length);
    this.finish({ type: 'draw', tenpai: ten, delta, waits: [0, 1, 2, 3].map(p => this.waits(p)) }, ten.includes(this.dealer));
  }
  finish(result, stay) {
    const s = this.s; s.phase = 'roundEnd'; s.calls = s.resp = null;
    result.before = s.scores.slice(); s.scores = s.scores.map((v, i) => v + result.delta[i]);
    const last = s.round === LAST[s.length] - 1, top = s.scores[this.dealer] === Math.max(...s.scores);
    result.stay = stay;
    result.over = s.scores.some(v => v < 0) || s.length === 'one' || last && (!stay || top);
    s.result = result;
  }
  next() {
    const s = this.s, r = s.result;
    if (s.phase !== 'roundEnd') return;
    if (r.over) { const t = this.ranking()[0].p; s.scores[t] += s.sticks * 1000; s.sticks = 0; s.phase = 'gameEnd'; return; }
    s.honba = r.stay || r.type === 'draw' ? s.honba + 1 : 0;
    if (!r.stay) s.round++;
    this.startRound();
  }
  ranking() { return this.s.scores.map((score, p) => ({ p, score })).sort((a, b) => b.score - a.score || a.p - b.p); }
}
MJ.Game = Game;
})();
