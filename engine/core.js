// 牌・シャンテン数・あがり判定・点数計算。画面には一切依存しない（Unity移植時はそのままC#へ写す層）。
// 牌の種類 k: 0-8 萬子 / 9-17 筒子 / 18-26 索子 / 27-30 東南西北 / 31 白 32 發 33 中。牌ID = k*4 + 0..3
(() => {
const MJ = globalThis.MJ ??= {};
const NUM = '一二三四五六七八九', HON = ['東','南','西','北','白','發','中'];
const kindOf = id => id >> 2;
const suitOf = k => k < 27 ? (k / 9 | 0) : 3;
const numOf = k => k < 27 ? k % 9 + 1 : 0;
const isHonor = k => k >= 27;
const isYaochu = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
const kindName = k => k < 27 ? (k % 9 + 1) + '萬筒索'[k / 9 | 0] : HON[k - 27];
const doraOf = ind => ind < 27 ? (ind / 9 | 0) * 9 + (ind % 9 + 1) % 9 : ind < 31 ? 27 + (ind - 26) % 4 : 31 + (ind - 30) % 3;
const countsOf = ids => { const c = new Array(34).fill(0); for (const i of ids) c[i >> 2]++; return c; };

// ---- 目標形までの距離 ----
// spec: 使ってよい順子(開始位置)・刻子・雀頭をビットで表す。1スートぶんの「目標形と手牌の重なり枚数」の最大を
// [面子数*2 + 雀頭有無] ごとに返す。距離 = 目標の枚数 - 重なり = あと何枚入れ替えれば完成か。
const spec = (run, tri, pair) => ({ run, tri, pair, cache: new Map() });
const SPEC = {
  all: spec(0x7f, 0x1ff, 0x1ff),
  tanyao: spec(0x3e, 0xfe, 0xfe),   // 2〜8だけ
  runOnly: spec(0x7f, 0, 0x1ff),
  triOnly: spec(0, 0x1ff, 0x1ff),
  outside: spec(0x41, 0x101, 0x101), // 1・9を含む組だけ
  ends: spec(0, 0x101, 0x101),
  hon: spec(0, 0x7f, 0x7f),
  none: spec(0, 0, 0),
};
const NG = -99;
function suitTable(c, off, len, sp) {
  let key = 0;
  for (let i = 0; i < len; i++) key = key * 5 + c[off + i];
  const hit = sp.cache.get(key);
  if (hit) return hit;
  let cur = new Int8Array(250).fill(NG);
  cur[0] = 0;
  for (let i = 0; i < len; i++) {
    const nx = new Int8Array(250).fill(NG);
    for (let r1 = 0; r1 < 5; r1++) for (let r2 = 0; r2 + r1 < 5; r2++) for (let m = 0; m < 5; m++) for (let p = 0; p < 2; p++) {
      const v = cur[(r1 * 5 + r2) * 10 + m * 2 + p];
      if (v < 0) continue;
      for (let n = 0; n + r1 + r2 < 5 && m + n < 5; n++) {
        if (n && !(sp.run >> i & 1)) break;
        for (let t = 0; t < 2; t++) {
          if (t && !(sp.tri >> i & 1) || m + n + t > 4) break;
          for (let q = 0; q + p < 2; q++) {
            if (q && !(sp.pair >> i & 1)) break;
            const target = r1 + r2 + n + 3 * t + 2 * q;
            if (target > 4) continue;
            const j = (n * 5 + r1) * 10 + (m + n + t) * 2 + p + q, w = v + Math.min(c[off + i], target);
            if (w > nx[j]) nx[j] = w;
          }
        }
      }
    }
    cur = nx;
  }
  const out = cur.slice(0, 10);
  sp.cache.set(key, out);
  return out;
}
function overlap(c, need, specs) {
  let acc = null;
  for (let s = 0; s < 4; s++) {
    const t = suitTable(c, s * 9, s < 3 ? 9 : 7, specs[s]);
    if (!acc) { acc = t; continue; }
    const nx = new Int8Array(10).fill(NG);
    for (let a = 0; a < 10; a++) if (acc[a] >= 0) for (let b = 0; b < 10; b++) if (t[b] >= 0) {
      const m = (a >> 1) + (b >> 1), p = (a & 1) + (b & 1);
      if (m <= need && p < 2 && acc[a] + t[b] > nx[m * 2 + p]) nx[m * 2 + p] = acc[a] + t[b];
    }
    acc = nx;
  }
  return acc[need * 2 + 1];
}
const ALL = [SPEC.all, SPEC.all, SPEC.all, SPEC.hon];
// need = 手の内で作る面子の数（4 - 鳴いた数）
const distance = (c, need, specs = ALL) => 3 * need + 2 - Math.max(0, overlap(c, need, specs));
const distChiitoi = c => { let p = 0, s = 0; for (const n of c) { if (n >= 2) p++; else if (n) s++; } p = Math.min(p, 7); return 14 - 2 * p - Math.min(s, 7 - p); };
const distKokushi = c => { let n = 0, p = 0; for (let k = 0; k < 34; k++) if (isYaochu(k) && c[k]) { n++; if (c[k] > 1) p = 1; } return 14 - n - p; };
const shanten = (c, melds = 0) => {
  const d = distance(c, 4 - melds);
  return (melds ? d : Math.min(d, distChiitoi(c), distKokushi(c))) - 1;
};
// 13枚形の待ち（牌の種類）。自分で4枚使い切っている牌は除く
function waits(c, melds = []) {
  if (shanten(c, melds.length) !== 0) return [];
  const own = c.slice();
  for (const m of melds) for (const t of m.tiles) own[t >> 2]++;
  const out = [];
  for (let k = 0; k < 34; k++) if (own[k] < 4) { c[k]++; if (shanten(c, melds.length) < 0) out.push(k); c[k]--; }
  return out;
}

// ---- あがり形の分解 ----
function decompose(c, need) {
  const out = [], sets = [];
  const rec = k => {
    while (k < 34 && !c[k]) k++;
    if (k === 34) { if (sets.length === need) out.push(sets.slice()); return; }
    if (sets.length === need) return;
    if (c[k] >= 3) { c[k] -= 3; sets.push({ run: false, k }); rec(k); sets.pop(); c[k] += 3; }
    if (k < 27 && k % 9 < 7 && c[k + 1] && c[k + 2]) {
      c[k]--; c[k + 1]--; c[k + 2]--; sets.push({ run: true, k }); rec(k); sets.pop(); c[k]++; c[k + 1]++; c[k + 2]++;
    }
  };
  const res = [];
  for (let p = 0; p < 34; p++) if (c[p] >= 2) {
    c[p] -= 2; out.length = 0; rec(0); c[p] += 2;
    for (const s of out) res.push({ pair: p, sets: s });
  }
  return res;
}

// ---- 役と点数 ----
// x: {counts(あがり牌込み), melds, win, tsumo, seat, round(風の牌種), riichi, double, ippatsu, last, rinshan, chankan, first, dora:[表示牌種], ura:[…]}
// 戻り値: null=形になっていない / {yaku:[{id,han}], han, fu, base, yakuman, dora}。yakuが空なら「役なし」
function evaluate(x) {
  const { counts: c, melds, win } = x, need = 4 - melds.length;
  const closed = melds.every(m => m.type === 'ankan');
  const all = c.slice();
  for (const m of melds) for (const t of m.tiles) all[t >> 2]++;
  const has = f => all.some((n, k) => n && f(k));
  const every = f => !has(k => !f(k));
  const common = [], ym0 = [];
  const add = (a, id) => a.push(id);
  if (x.double) add(common, 'double'); else if (x.riichi) add(common, 'riichi');
  if (x.ippatsu) add(common, 'ippatsu');
  if (x.tsumo && closed) add(common, 'tsumo');
  if (x.last && !x.rinshan) add(common, x.tsumo ? 'haitei' : 'houtei');
  if (x.rinshan) add(common, 'rinshan');
  if (x.chankan) add(common, 'chankan');
  if (x.first && x.tsumo) add(ym0, x.seat === 27 ? 'tenhou' : 'chiihou');
  const suits = new Set(); let honor = false;
  all.forEach((n, k) => { if (n) k < 27 ? suits.add(suitOf(k)) : honor = true; });
  if (every(k => !isYaochu(k))) add(common, 'tanyao');
  if (suits.size === 1) add(common, honor ? 'honitsu' : 'chinitsu');
  if (!suits.size) add(ym0, 'tsuuiisou');
  if (every(isYaochu) && suits.size) honor ? add(common, 'honroutou') : add(ym0, 'chinroutou');
  if (every(k => [19, 20, 21, 23, 25, 32].includes(k))) add(ym0, 'ryuuiisou');
  const cand = [];
  if (!melds.length) {
    if (distKokushi(c) === 0) cand.push({ y: [], ym: ['kokushi', ...ym0.filter(i => /hou$/.test(i))], fu: 30 });
    if (distChiitoi(c) === 0 && c.every(n => n === 0 || n === 2)) cand.push({ y: ['chiitoi', ...common], ym: ym0.slice(), fu: 25 });
  }
  const yakuhai = k => (k === x.seat ? 1 : 0) + (k === x.round ? 1 : 0) + (k > 30 ? 1 : 0);
  for (const d of decompose(c, need)) {
    // あがり牌がどの組に入ったかで符と暗刻の数が変わるため、すべて試して最も高いものを採る
    const spots = d.sets.map((s, i) => i).filter(i => d.sets[i].run ? win >= d.sets[i].k && win <= d.sets[i].k + 2 && suitOf(win) === suitOf(d.sets[i].k) : d.sets[i].k === win);
    if (d.pair === win) spots.push(-1);
    for (const spot of spots) {
      const g = d.sets.map((s, i) => ({ ...s, conc: !(i === spot && !x.tsumo), kan: false }));
      for (const m of melds) g.push({ run: m.type === 'chi', k: m.k, conc: m.type === 'ankan', kan: /kan/.test(m.type) });
      const runs = g.filter(s => s.run), tris = g.filter(s => !s.run), y = common.slice(), ym = ym0.slice();
      let waitFu = 0;
      if (spot === -1) waitFu = 2;
      else if (d.sets[spot].run) { const o = win - d.sets[spot].k, n = d.sets[spot].k % 9; if (o === 1 || o === 2 && n === 0 || o === 0 && n === 6) waitFu = 2; }
      const pinfu = closed && runs.length === 4 && !yakuhai(d.pair) && !waitFu;
      if (pinfu) y.push('pinfu');
      for (const s of tris) {
        if (s.k === x.seat) y.push('seat');
        if (s.k === x.round) y.push('round');
        if (s.k === 31) y.push('haku'); if (s.k === 32) y.push('hatsu'); if (s.k === 33) y.push('chun');
      }
      if (closed) {
        const m = {}; runs.forEach(s => m[s.k] = (m[s.k] || 0) + 1);
        const pairs = Object.values(m).reduce((a, n) => a + (n >> 1), 0);
        if (pairs === 2) y.push('ryanpeikou'); else if (pairs === 1) y.push('iipeikou');
      }
      const hasRun = k => runs.some(s => s.k === k), hasTri = k => tris.some(s => s.k === k);
      for (let n = 0; n < 7; n++) if (hasRun(n) && hasRun(n + 9) && hasRun(n + 18)) y.push('sanshoku');
      for (let n = 0; n < 9; n++) if (hasTri(n) && hasTri(n + 9) && hasTri(n + 18)) y.push('sandoukou');
      for (let s = 0; s < 27; s += 9) if (hasRun(s) && hasRun(s + 3) && hasRun(s + 6)) y.push('ittsu');
      if (runs.length && isYaochu(d.pair) && g.every(s => s.run ? s.k % 9 === 0 || s.k % 9 === 6 : isYaochu(s.k))) y.push(honor ? 'chanta' : 'junchan');
      const ankou = tris.filter(s => s.conc).length, kans = g.filter(s => s.kan).length;
      if (tris.length === 4) { if (ankou === 4) ym.push('suuankou'); else y.push('toitoi'); }
      if (ankou === 3) y.push('sanankou');
      if (kans === 3) y.push('sankantsu'); if (kans === 4) ym.push('suukantsu');
      const drag = tris.filter(s => s.k > 30).length, wind = tris.filter(s => s.k > 26 && s.k < 31).length;
      if (drag === 3) ym.push('daisangen'); else if (drag === 2 && d.pair > 30) y.push('shousangen');
      if (wind === 4) ym.push('daisuushii'); else if (wind === 3 && d.pair > 26 && d.pair < 31) ym.push('shousuushii');
      if (closed && !melds.length && suits.size === 1 && !honor) {
        const b = (win / 9 | 0) * 9;
        if ([3,1,1,1,1,1,1,1,3].every((n, i) => c[b + i] >= n)) ym.push('chuuren');
      }
      let fu = 20;
      if (closed && !x.tsumo) fu += 10;
      if (x.tsumo && !pinfu) fu += 2;
      fu += waitFu + 2 * yakuhai(d.pair);
      for (const s of tris) fu += 2 * (isYaochu(s.k) ? 2 : 1) * (s.conc ? 2 : 1) * (s.kan ? 4 : 1);
      fu = Math.ceil(fu / 10) * 10;
      if (!closed && fu === 20) fu = 30;
      cand.push({ y, ym, fu });
    }
  }
  let best = null;
  for (const e of cand) {
    const r = { yaku: [], han: 0, fu: e.fu, yakuman: e.ym.length, dora: 0, ura: 0, closed };
    if (e.ym.length) { r.yaku = e.ym.map(id => ({ id, han: 13 })); r.han = 13 * e.ym.length; r.base = 8000 * e.ym.length; }
    else {
      r.yaku = e.y.map(id => ({ id, han: MJ.YAKU[id].han[closed ? 0 : 1] }));
      const h = r.yaku.reduce((a, b) => a + b.han, 0);
      if (h) {
        for (const i of x.dora || []) r.dora += all[doraOf(i)];
        if (x.riichi || x.double) for (const i of x.ura || []) r.ura += all[doraOf(i)];
      }
      r.han = h + r.dora + r.ura;
      r.base = h ? basePoints(r.han, r.fu) : 0;
    }
    if (!best || r.base > best.base || r.base === best.base && (r.han > best.han || r.han === best.han && r.fu > best.fu)) best = r;
  }
  return best;
}
const basePoints = (han, fu) => han >= 13 ? 8000 : han >= 11 ? 6000 : han >= 8 ? 4000 : han >= 6 ? 3000 : Math.min(han >= 5 ? 2000 : fu * 2 ** (2 + han), 2000);
const limitName = r => r.yakuman > 1 ? r.yakuman + '倍役満' : r.yakuman ? '役満' : r.han >= 13 ? '数え役満' : r.base >= 6000 ? '三倍満' : r.base >= 4000 ? '倍満' : r.base >= 3000 ? '跳満' : r.base >= 2000 ? '満貫' : '';
const up100 = n => Math.ceil(n / 100) * 100;
// loser=null ならツモ。各家の増減を返す（供託は含まない）
function payments(winner, loser, dealer, base, honba) {
  const d = [0, 0, 0, 0];
  if (loser != null) { const v = up100(base * (winner === dealer ? 6 : 4)) + 300 * honba; d[loser] -= v; d[winner] += v; }
  else for (let p = 0; p < 4; p++) if (p !== winner) { const v = up100(base * (winner === dealer || p === dealer ? 2 : 1)) + 100 * honba; d[p] -= v; d[winner] += v; }
  return d;
}
Object.assign(MJ, { kindOf, suitOf, numOf, isHonor, isYaochu, kindName, doraOf, countsOf, SPEC, ALL, distance, distChiitoi, distKokushi, shanten, waits, decompose, evaluate, basePoints, limitName, payments });
})();
