// 手の分析・CPUの思考・ヒント文・役への近さ。CPUもヒントも、その人から見える情報だけを使う。
(() => {
const MJ = globalThis.MJ;
const { SPEC, ALL, distance, distChiitoi, distKokushi, shanten, waits, isYaochu, doraOf, kindName, YAKU } = MJ;
const S = SPEC;

// ---- 役ごとの距離（完成まであと何枚か）。melds と両立しない役は Infinity ----
const yakuhaiKinds = (g, p) => { const a = new Set([31, 32, 33, g.seatWind(p), g.roundWind]); return [...a]; };
function required(c, need, sets, specs = ALL) { // sets: 必ず作る組（牌種の配列）を先に取り、残りを最大化
  if (sets.length > need) return Infinity;
  const r = c.slice(); let got = 0;
  for (const s of sets) for (const k of s) if (r[k]) { r[k]--; got++; }
  return 3 * sets.length - got + distance(r, need - sets.length, specs);
}
const tri = k => [k, k, k], run = k => [k, k + 1, k + 2];
function routes(g, p) { // [役id, 距離関数(c)]。鳴いた組との両立はここで判定
  const m = g.s.players[p].melds, need = 4 - m.length, open = !g.closed(p), out = [];
  const setsOk = f => m.every(x => f(x.type === 'chi' ? run(x.k) : tri(x.k), x.type === 'chi', x));
  const done = s => m.some(x => (x.type === 'chi') === (s[0] !== s[1]) && x.k === s[0]);
  const req = (id, sets, specs) => out.push([id, c => { const rest = sets.filter(s => !done(s)); return required(c, need, rest, specs); }]);
  if (setsOk(s => s.every(k => !isYaochu(k)))) out.push(['tanyao', c => distance(c, need, [S.tanyao, S.tanyao, S.tanyao, S.none])]);
  for (const k of yakuhaiKinds(g, p)) {
    const id = k === 31 ? 'haku' : k === 32 ? 'hatsu' : k === 33 ? 'chun' : k === g.seatWind(p) ? 'seat' : 'round';
    req(id, [tri(k)]);
  }
  if (setsOk((s, chi) => !chi)) out.push(['toitoi', c => distance(c, need, [S.triOnly, S.triOnly, S.triOnly, S.hon])]);
  for (let s = 0; s < 3; s++) {
    if (setsOk(a => a[0] >= 27 || (a[0] / 9 | 0) === s)) out.push(['honitsu', c => distance(c, need, [0, 1, 2].map(i => i === s ? S.all : S.none).concat(S.hon))]);
    if (setsOk(a => a[0] < 27 && (a[0] / 9 | 0) === s)) out.push(['chinitsu', c => distance(c, need, [0, 1, 2].map(i => i === s ? S.all : S.none).concat(S.none))]);
    req('ittsu', [run(s * 9), run(s * 9 + 3), run(s * 9 + 6)]);
  }
  for (let n = 0; n < 7; n++) req('sanshoku', [run(n), run(n + 9), run(n + 18)]);
  if (setsOk(a => a.some(isYaochu))) {
    out.push(['chanta', c => distance(c, need, [S.outside, S.outside, S.outside, S.hon])]);
    if (setsOk(a => a[0] < 27)) out.push(['junchan', c => distance(c, need, [S.outside, S.outside, S.outside, S.none])]);
  }
  req('daisangen', [tri(31), tri(32), tri(33)]);
  for (let i = 31; i < 34; i++) { const t = [31, 32, 33].filter(k => k !== i).map(tri); out.push(['shousangen', c => { const r = c.slice(); const rest = t.filter(s => !done(s)); let got = 0; for (const s of rest) { const n = Math.min(3, r[s[0]]); got += n; r[s[0]] -= n; } if (rest.length > need) return Infinity; got += Math.min(2, r[i]); r[i] = 0; const left = need - rest.length; let b = 0; { const q = r.slice(); b = 3 * left + 2 - distance(q, left); } return 3 * need + 2 - got - Math.min(b, 3 * left); }]); }
  if (!open) {
    out.push(['riichi', c => m.length ? distance(c, need) : shanten(c, 0) + 1]);
    if (!m.length) {
      const pr = [0, 1, 2, 3, 4, 5, 6].map(i => 27 + i).filter(k => !yakuhaiKinds(g, p).includes(k)).reduce((a, k) => a | 1 << k - 27, 0);
      const hp = pinfuSpec[pr] ??= { run: 0, tri: 0, pair: pr, cache: new Map() };
      out.push(['pinfu', c => distance(c, 4, [S.runOnly, S.runOnly, S.runOnly, hp])]);
      out.push(['chiitoi', distChiitoi], ['kokushi', distKokushi]);
      out.push(['suuankou', c => distance(c, 4, [S.triOnly, S.triOnly, S.triOnly, S.hon])]);
      for (let k = 0; k < 25; k++) if (k % 9 < 7) req('iipeikou', [run(k), run(k)]);
    }
  }
  return out;
}
const pinfuSpec = {};
const OPEN_IDS = ['tanyao', 'seat', 'round', 'haku', 'hatsu', 'chun', 'toitoi', 'honitsu', 'chinitsu', 'ittsu', 'sanshoku'];
// 鳴いた手は「役が付く形」への距離で考える（役なしテンパイを避けるため）
function makeShanten(g, p, melds = g.s.players[p].melds) {
  if (melds.every(m => m.type === 'ankan')) return c => shanten(c, melds.length);
  const fake = { s: { players: { [p]: { melds } } }, closed: () => false, seatWind: () => g.seatWind(p), roundWind: g.roundWind };
  const rs = routes(fake, p).filter(r => OPEN_IDS.includes(r[0]));
  return c => { let b = 9; for (const [, f] of rs) b = Math.min(b, f(c)); return b - 1; };
}
// いまの手で近い役の一覧
function yakuProgress(g, p) {
  const c = g.counts(p), base = g.closed(p) ? shanten(c, g.s.players[p].melds.length) + 1 : distance(c, 4 - g.s.players[p].melds.length);
  const vis = g.visible(p), closed = g.closed(p), best = {};
  for (const [id, f] of routes(g, p)) {
    const d = f(c);
    if (d <= base + 3 && (!best[id] || d < best[id].d)) best[id] = { id, d, f };
  }
  const k0 = { haku: 31, hatsu: 32, chun: 33, seat: g.seatWind(p), round: g.roundWind };
  const list = Object.values(best).filter(e => {
    if (e.id in k0) { const k = k0[e.id]; const has = g.s.players[p].melds.some(m => m.k === k && m.type !== 'chi'); if (!has && (c[k] < 1 || 4 - vis[k] < 3 - c[k])) return false; }
    if (e.id === 'chinitsu' && best.honitsu && e.d > base + 1) return false;
    if (e.id === 'suuankou' && e.d > 2) return false;
    if (e.id === 'riichi' && g.s.players[p].riichi) return true;
    return e.d <= base + (YAKU[e.id].han[0] >= 3 ? 3 : 2);
  }).map(e => {
    const need = c.slice(), keep = new Array(34).fill(0); // 1枚ずつ外して距離が変わらない牌 = この役には不要
    let d = e.d;
    for (let k = 33; k >= 0; k--) while (need[k]) { need[k]--; if (e.f(need) > d) { need[k]++; break; } }
    need.forEach((n, k) => keep[k] = n);
    const gap = e.d - base;
    return { id: e.id, dist: e.d, gap, han: YAKU[e.id].han[closed ? 0 : 1], keep };
  });
  list.sort((a, b) => (a.gap * 2 - Math.min(a.han, 6) * .6) - (b.gap * 2 - Math.min(b.han, 6) * .6) || a.dist - b.dist);
  return { base, list: list.slice(0, 7) };
}

// ---- 捨て牌の比較 ----
function discardTable(g, p, tiles) {
  const c = g.counts(p), vis = g.visible(p), pl = g.s.players[p], sh = makeShanten(g, p), dora = g.doraInd.map(doraOf), yh = yakuhaiKinds(g, p);
  const kinds = [...new Set(tiles.map(t => t >> 2))];
  const rows = kinds.map(k => {
    c[k]--;
    const s = sh(c), accept = [];
    for (let q = 0; q < 34; q++) if (vis[q] < 4 && c[q] < 4) { c[q]++; if (sh(c) < s) accept.push({ k: q, left: 4 - vis[q] }); c[q]--; }
    c[k]++;
    const count = accept.reduce((a, b) => a + b.left, 0);
    // 同点のときの好み: ドラと役牌の対子は残し、孤立した字牌・端の牌から切る
    let keep = 0;
    if (dora.includes(k)) keep += 3;
    if (yh.includes(k)) keep += c[k] >= 2 ? 3 : .8;
    keep += k >= 27 ? 0 : 1 + Math.min(k % 9, 8 - k % 9) * .35;
    return { k, tile: tiles.filter(t => t >> 2 === k).at(-1), sh: s, accept, count, score: -s * 100 + count - keep * 1.2 };
  });
  return rows.sort((a, b) => b.score - a.score);
}
const threats = (g, p) => [0, 1, 2, 3].filter(q => q !== p && g.s.players[q].riichi);
// リーチ者への危険度 0=絶対安全 … 12
function danger(g, p, k, vis = g.visible(p)) {
  let worst = 0, why = '';
  for (const q of threats(g, p)) {
    const pl = g.s.players[q], safe = new Set([...pl.river.map(r => r.id >> 2), ...pl.passed]);
    let d, w;
    if (safe.has(k)) { d = 0; w = '現物'; }
    else if (k >= 27) { d = vis[k] >= 4 ? 0 : vis[k] === 3 ? 1 : vis[k] === 2 ? 3 : 6; w = vis[k] >= 3 ? '残りが少ない字牌' : '字牌'; }
    else {
      const n = k % 9, lo = n < 3 || safe.has(k - 3), hi = n > 5 || safe.has(k + 3);
      if (lo && hi) { d = n === 0 || n === 8 ? 2 : n === 1 || n === 7 ? 3.5 : 4.5; w = 'スジ'; }
      else { d = n === 0 || n === 8 ? 7 : n === 1 || n === 7 ? 9 : n === 2 || n === 6 ? 10.5 : 12; w = '情報なし'; }
    }
    if (d >= worst) { worst = d; why = w; }
  }
  return { d: worst, why };
}
// 押すか降りるか。true=降りる
const shouldFold = (g, p, sh, best) => threats(g, p).length > 0 && (sh >= 2 || sh === 1 && danger(g, p, best.k).d > 6);

// ---- 鳴きの評価 ----
function judgeCalls(g, p) {
  const s = g.s, o = s.calls[p], pl = s.players[p], c = g.counts(p), k = s.last.id >> 2, n = pl.melds.length, wasOpen = !g.closed(p);
  const before = makeShanten(g, p)(c), yh = yakuhaiKinds(g, p), out = [];
  const test = (type, use, mk, index) => {
    const melds = [...pl.melds, { type, k: mk, tiles: [...use, s.last.id] }], sh = makeShanten(g, p, melds), d = c.slice();
    for (const t of use) d[t >> 2]--;
    let after = 9; // 鳴いたあと最善の1枚を切った形
    for (let q = 0; q < 34; q++) if (d[q]) { d[q]--; after = Math.min(after, sh(d)); d[q]++; }
    const yaku = type === 'pon' && yh.includes(k);
    out.push({ type, index, before, after, yaku, good: after < before && (yaku || wasOpen || after <= 1 && before >= 1) });
  };
  if (o.pon) test('pon', o.pon, k);
  o.chi.forEach((x, i) => test('chi', x.use, k + x.d, i));
  return out.sort((a, b) => b.good - a.good || a.after - b.after || b.yaku - a.yaku);
}

// ---- CPU: 0よわい 1ふつう 2つよい ----
const AI = {
  turn(g, p) {
    const lv = g.s.levels[p], o = g.turnOptions(p), pl = g.s.players[p], r = () => g.rand();
    if (o.tsumo) return { type: 'tsumo' };
    if (pl.riichi) return { type: 'discard', tile: g.s.drawn };
    const rows = discardTable(g, p, o.discards); let pick = rows[0];
    const ank = o.kans.find(k => k.type === 'ankan');
    if (ank && lv > 0 && !threats(g, p).length) { // 手が遅くならないカンだけ
      const c = g.counts(p); c[ank.k] = 0;
      if (g.closed(p) && shanten(c, pl.melds.length + 1) <= pick.sh) return { type: 'kan', kan: ank };
    }
    if (o.riichi.length && pick.sh === 0) {
      const row = rows.find(x => o.riichi.some(t => t >> 2 === x.k) && x.sh === 0 && x.count > 0);
      if (row && r() < [.55, .9, 1][lv]) return { type: 'riichi', tile: o.riichi.find(t => t >> 2 === row.k) };
    }
    if (r() < [.38, .16, 0][lv]) { // うっかり: 少し損な牌を切る
      const soft = rows.filter(x => x.sh <= rows[0].sh + 1).slice(0, lv ? 4 : 6); pick = soft[r() * soft.length | 0];
    }
    if (lv > 0 && shouldFold(g, p, rows[0].sh, rows[0]) && (lv === 2 || r() < .6)) {
      const vis = g.visible(p); pick = rows.map(x => ({ x, d: danger(g, p, x.k, vis).d })).sort((a, b) => a.d - b.d || b.x.score - a.x.score)[0].x;
    }
    return { type: 'discard', tile: pick.tile };
  },
  call(g, p) {
    const lv = g.s.levels[p], o = g.s.calls[p];
    if (o.ron) return { type: 'ron' };
    if (threats(g, p).length && lv > 0 && g.closed(p)) return { type: 'pass' };
    const b = judgeCalls(g, p)[0];
    if (b && b.good && g.rand() < [.3, .7, .9][lv] && (lv > 0 || b.yaku || !g.closed(p))) return { type: b.type, index: b.index };
    return { type: 'pass' };
  },
};

// ---- ヒント ---- 文中の {{k}} は牌の画像に置き換わる
const T = k => `{{${k}}}`, list = (a, n = 6) => a.slice(0, n).map(T).join('') + (a.length > n ? 'など' : '');
const far = sh => sh <= 0 ? 'テンパイ（あと1枚であがり）' : `テンパイまであと${sh}枚`;
const yakuNames = r => r.yaku.map(y => YAKU[y.id].name).join('・') + (r.dora + r.ura ? `・ドラ${r.dora + r.ura}` : '');
function whyDiscard(g, p, row) {
  const c = g.counts(p), k = row.k, yh = yakuhaiKinds(g, p), near = d => k < 27 && (k % 9) + d >= 0 && (k % 9) + d < 9 && c[k + d] > 0;
  if (k >= 27 && c[k] === 1) return yh.includes(k) ? `${T(k)}は3枚で役になりますが、まだ1枚だけ。早めに手放してOKです。` : `${T(k)}は連番にできず、3枚集めても役にならない字牌です。`;
  if (c[k] === 1 && ![-2, -1, 1, 2].some(near)) return `${T(k)}のまわりに牌がなく、組になりにくい牌です。`;
  if (k < 27 && (k % 9 === 0 || k % 9 === 8) && c[k] === 1) return `端の${T(k)}は、つながる相手が少ない牌です。`;
  if (c[k] >= 2) return `${T(k)}は1枚減らしても、いまの組が崩れません。`;
  return `${T(k)}を切っても、有効な牌をいちばん多く残せます。`;
}
function hintTurn(g, p) {
  const o = g.turnOptions(p), pl = g.s.players[p], out = { tile: null, title: '', body: [], warn: [], accept: [] };
  if (!o) return null;
  if (o.tsumo) { const r = g.evalWin(p, g.s.drawn, true); out.title = 'ツモあがり'; out.body.push(`役: ${yakuNames(r)}`); out.act = 'tsumo'; return out; }
  if (pl.riichi) { out.tile = g.s.drawn; out.title = 'リーチ中。引いた牌を切る'; return out; }
  const rows = discardTable(g, p, o.discards), b = rows[0], th = threats(g, p);
  if (o.noYaku) out.warn.push('形は完成していますが、役がないのであがれません。');
  if (o.riichi.length && b.sh === 0) {
    const row = rows.find(x => o.riichi.some(t => t >> 2 === x.k) && x.sh === 0 && x.count) ;
    if (row) {
      const fur = pl.river.some(r => row.accept.some(a => a.k === r.id >> 2));
      out.tile = o.riichi.find(t => t >> 2 === row.k); out.act = 'riichi'; out.accept = row.accept;
      out.title = 'リーチできる'; out.body.push(`「リーチ」を押して${T(row.k)}を捨てると、待ちは${list(row.accept.map(a => a.k))}（残り${row.count}枚）。`);
      if (fur) out.warn.push('待ち牌を自分で捨てているためフリテンです。ロンはできず、ツモでだけあがれます。');
      return out;
    }
  }
  if (shouldFold(g, p, b.sh, b)) {
    const vis = g.visible(p), s = rows.map(x => ({ x, ...danger(g, p, x.k, vis) })).sort((a, c) => a.d - c.d || c.x.score - a.x.score)[0];
    out.tile = s.x.tile; out.title = `守る。${T(s.x.k)}を切る`;
    out.body.push(s.d === 0 ? `リーチした人は${T(s.x.k)}でロンできません（${s.why}）。` : s.d < 5 ? `${T(s.x.k)}は${s.why}なので、比較的当たりにくい牌です。` : '絶対に安全な牌がないので、当たりにくいものを選びました。');
    out.body.push(`自分の手は${far(b.sh)}。振り込みを避ける。`);
    return out;
  }
  out.tile = b.tile; out.accept = b.accept;
  out.title = `${T(b.k)}を切る`;
  out.body.push(whyDiscard(g, p, b));
  if (b.sh < 8) out.body.push(b.sh === 0 ? `これで${far(0)}。待ちは${list(b.accept.map(a => a.k))}（残り${b.count}枚）。` : `${far(b.sh)}。ほしい牌 ${list(b.accept.map(a => a.k), 8)}`);
  if (th.length) out.warn.push('リーチしている人がいます。自分も完成が近いので攻めますが、振り込みには注意。');
  return out;
}
function hintCall(g, p) {
  const o = g.s.calls[p], k = g.s.last.id >> 2, out = { title: '', body: [], warn: [], act: 'pass', accept: [] };
  if (o.ron) { const r = g.evalWin(p, g.s.last.id, false, g.s.last.chankan); out.title = 'ロンあがり'; out.body.push(`役: ${yakuNames(r)}`); out.act = 'ron'; return out; }
  if (o.furiten) out.warn.push(`${T(k)}であがりの形ですが、フリテンのためロンできません。`);
  if (o.noYaku) out.warn.push(`${T(k)}で形は完成しますが、役がないためロンできません。`);
  const b = judgeCalls(g, p)[0], word = b && (b.type === 'pon' ? 'ポン' : 'チー');
  if (b && b.good && !(threats(g, p).length && b.after > 0)) {
    out.act = b.type; out.index = b.index; out.title = `${word}する`;
    out.body.push(b.yaku ? `${T(k)}が3枚そろい、役が確定します。` : `鳴くと${far(b.after)}になり、手が進みます。`);
    if (g.closed(p)) out.body.push('鳴いたあとはリーチできなくなります。');
  } else {
    out.title = '見送る';
    out.body.push(b && b.after >= b.before ? '鳴いても、役のあるあがりには近づきません。' : g.closed(p) ? '鳴かずに進めれば、リーチという役が残ります。' : 'いまは形を崩さず進めましょう。');
  }
  return out;
}
function previewDiscard(g, p, tile) {
  const r = discardTable(g, p, [tile])[0], th = threats(g, p).length ? danger(g, p, tile >> 2) : null;
  return { ...r, text: far(r.sh), danger: th };
}
Object.assign(MJ, { AI, discardTable, yakuProgress, hintTurn, hintCall, previewDiscard, danger, threats, judgeCalls, yakuhaiKinds });
})();
