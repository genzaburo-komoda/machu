{
const MJ = globalThis.MJ, $ = i => document.getElementById(i), ME = 0;
const LV = ['よわい', 'ふつう', 'つよい'], LEN = { one: '1局だけ', east: '東風戦', south: '半荘戦' };
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = s => esc(s).replace(/\{\{(\d+)\}\}/g, (_, k) => MJ.img(+k, 'mt')).replace(/\n/g, '<br>');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const set = Object.assign({ level: 0, length: 'east', hint: 'full', speed: 1, num: false, tap: 'two', bgm: 2, se: 1, fx: 2 }, load('mj.set'));
const SD = MJ.sound, FX = MJ.fx; SD.set = FX.set = set; const PAN = [0, .45, 0, -.45], se = (n, p = 0, d) => SD.play(n, { me: p === ME, pan: PAN[p] }, d);
for (const t of ['pointerup', 'keydown']) document.addEventListener(t, () => SD.unlock(), true);
let g = null, token = 0, wake = null, sel = null, tab = 'near', yakuSel = null, peek = false, table = null, playing = false;
const DELAY = [1100, 650, 260];

// ---- 進行 ----
const wait = () => new Promise(r => wake = r);
const human = a => { const w = wake; wake = null; sel = null; peek = false; w?.(a); };
function say(p, text) { const e = document.createElement('div'); e.className = 'say s' + p; e.textContent = text; $('labels').append(e); setTimeout(() => e.remove(), 1100); return sleep(700); }
const shout = (p, text, kind, ms) => FX.lv > 1 ? FX.cut(text, MJ.NAMES[p], kind, set.speed === 2 ? Math.min(ms, /riichi/.test(kind) ? 950 : 800) : ms) : say(p, text);
const won = (p, text, from) => { SD.duck(4200); se(p === ME ? 'win' : from === ME ? 'hit' : 'other', p); return shout(p, text, p === ME ? 'win' : from === ME ? 'hit' : 'other', p === ME ? 1800 : 1150); };
let veil = false, chance = ''; // veil: めくる前のツモ牌を隠す
const save = () => store('mj.save', playing && g.s.phase !== 'gameEnd' ? g.s : null);
async function run() {
  const tk = ++token, live = () => tk === token; playing = true; $('app').classList.remove('idle');
  while (live()) {
    const s = g.s; save();
    if (s.phase === 'turn') {
      const p = s.turn, o = g.turnOptions(p); let a; const mine = p === ME && s.players[ME].riichi && s.drawn != null; veil = mine && FX.lv > 1 && set.speed < 2; draw(true); if (s.drawn != null) se('draw', p);
        if (veil) { await sleep(180); if (!live()) return; await FX.flip(s.drawn >> 2, !!o.tsumo); veil = false; if (!live()) return; draw(); }
        if (p === ME && (o.tsumo || o.riichi.length) && chance !== s.round + '.' + s.honba + !!o.tsumo) { chance = s.round + '.' + s.honba + !!o.tsumo; se('chance'); }
      if (p === ME) {
        if (s.players[ME].riichi && !o.tsumo && !o.kans.length) { await sleep(DELAY[set.speed] * (mine && FX.lv > 1 ? .5 : 1)); a = { type: 'discard', tile: s.drawn }; }
        else a = await wait();
      } else { await sleep(DELAY[set.speed]); a = MJ.AI.turn(g, p); }
      if (!live()) return;
      if (a.type === 'riichi') { se('riichi', p); await shout(p, 'リーチ', 'riichi' + (p === ME ? ' me' : ''), 1250); }
      if (a.type === 'kan') { se('kan', p); await say(p, 'カン'); }
      if (a.type === 'tsumo') await won(p, 'ツモ');
      if (!live()) return;
      g.act(p, a); if (/discard|riichi/.test(a.type)) se('discard', p, .13);
    } else if (s.phase === 'call') {
      draw(true);
      for (const p of [1, 2, 3]) if (s.calls[p] && !s.resp[p] && s.calls.some((c, i) => c && i !== p && !s.resp[i])) g.respond(p, MJ.AI.call(g, p));
      let p = [0, 1, 2, 3].find(i => s.calls[i] && !s.resp[i]), a;
      if (p === ME) { se('ask'); a = await wait(); } else { await sleep(DELAY[set.speed] * .6); a = MJ.AI.call(g, p); }
      if (!live()) return;
      const n = s.players.map(q => q.melds.length); g.respond(p, a);
      const word = g.s.phase === 'roundEnd' && g.s.result.type === 'win' ? [g.s.result.winner, 'ロン'] : s.players.map((q, i) => q.melds.length > n[i] ? [i, { chi: 'チー', pon: 'ポン' }[q.melds.at(-1).type] || 'カン'] : null).find(Boolean);
      if (word?.[1] === 'ロン') await won(...word, g.s.result.from); else if (word) { draw(); se({ チー: 'chi', ポン: 'pon' }[word[1]] || 'kan', word[0]); await say(...word); }
    } else if (s.phase === 'roundEnd') { draw(); await sleep(500); if (!live()) return; showResult(); await wait(); if (!live()) return; closeModal(); g.next(); }
    else { draw(); save(); showFinal(); return; }
  }
}
function begin(saved) { sheet(innerWidth > innerHeight && innerHeight <= 500 && !!set.panel); yakuSel = sel = null; g = new MJ.Game(saved ? { saved } : { length: set.length, levels: [null, set.level, set.level, set.level] }); closeModal(); run(); }

// ---- 描画 ----
const myTurn = () => playing && g.s.phase === 'turn' && g.s.turn === ME && !!wake;
const myCall = () => playing && g.s.phase === 'call' && !!g.s.calls[ME] && !g.s.resp[ME];
function draw(anim) { queueMicrotask(() => paint(anim)); }
const seat = p => `<span class="${p === g.dealer ? 'oya' : ''}">${'東南西北'[g.seatWind(p) - 27]}</span>`;
let hint = null, hintKey = '';
function getHint() {
  const s = g.s, key = [s.round, s.honba, s.phase, s.turn, s.pos, s.kans, s.last?.id, s.players[ME].hand.length].join();
  if (key !== hintKey) { hintKey = key; hint = myTurn() ? MJ.hintTurn(g, ME) : myCall() ? MJ.hintCall(g, ME) : null; if (!hint) hintKey = ''; }
  return hint;
}
function paint(anim = false) {
  if (!g) return;
  const s = g.s, me = s.players[ME], o = myTurn() ? g.turnOptions(ME) : null, h = getHint(), on = set.hint !== 'off' || peek;
  const says = [...document.querySelectorAll('.say')]; $('labels').replaceChildren(...says);
  $('info').innerHTML = playing ? `<span>残り${g.remaining}枚</span><b>ドラ</b><div class="dr" data-n="${g.doraInd.length}">${g.doraInd.map(k => MJ.img(MJ.doraOf(k), 'mt')).join('')}</div><span class="sr">${s.scores.map((v, i) => `${MJ.NAMES[i]}${v}点${s.players[i].riichi ? 'リーチ中' : ''}`).join('、')}</span>` : '';
  // 手牌
  $('app').classList.toggle('hot', playing && me.riichi && /turn|call/.test(s.phase));
  const drawn = s.phase === 'turn' && s.turn === ME && s.drawn != null ? s.drawn : null;
  const tiles = me.hand.filter(t => t !== drawn).sort((a, b) => a - b); if (drawn != null && !veil) tiles.push(drawn);
  const ys = yakuSel && near()?.list.find(y => y.id === yakuSel), left = ys ? ys.keep.slice() : null;
  const own = [], H = tiles.map(t => {
    const k = t >> 2, can = o?.discards.includes(t), c = ['t']; let keep = false;
    if (t === drawn) c.push('drawn'); if (t === sel) c.push('sel'); if (o && !can) c.push('ban');
    if (left) { if (left[k] > 0) { left[k]--; keep = true; } c.push(keep ? 'keep' : 'dim'); }
    else if (can && on && set.hint !== 'off' && h?.tile === t) c.push('rec');
    own.push({ id: t, drawn: t === drawn, sel: t === sel, dim: !!left && !keep || !!o && !can });
    return `<button class="${c.join(' ')}" data-t="${t}" ${can ? '' : 'disabled'} aria-label="${MJ.kindName(k)}${t === sel ? ' 選択中。もう一度押すと捨てます' : ''}">${table ? '' : MJ.img(k)}</button>`;
  });
  const focus = document.activeElement?.dataset?.t; $('hand').innerHTML = playing ? H.join('') : ''; if (focus) $('hand').querySelector(`[data-t="${focus}"]`)?.focus({ preventScroll: true });
  table?.sync(g, playing ? own : tiles.map(id => ({ id })), anim); place();
  // 行動ボタン
  const B = [], btn = (a, label, cls = '') => B.push(`<button class="act ${cls}${on && h?.act === a.type && (a.index || 0) === (h.index || 0) ? ' rec' : ''}" data-a='${JSON.stringify(a)}'>${label}</button>`);
  if (o) {
    if (o.tsumo) btn({ type: 'tsumo' }, 'ツモ', 'win big');
    if (o.riichi.length) { const t = o.riichi.includes(sel) ? sel : h?.act === 'riichi' && o.riichi.includes(h.tile) ? h.tile : o.riichi[0]; btn({ type: 'riichi', tile: t }, `リーチ${MJ.img(t >> 2)}`, 'big'); }
    for (const k of o.kans) btn({ type: 'kan', kan: k }, `カン ${MJ.img(k.k)}`);
    if (sel != null && o.discards.includes(sel)) btn({ type: 'discard', tile: sel }, `${MJ.img(sel >> 2)}を切る`);
    else if (me.riichi) btn({ type: 'discard', tile: s.drawn }, 'ツモ切り');
  } else if (myCall()) {
    const c = s.calls[ME];
    if (c.ron) btn({ type: 'ron' }, 'ロン', 'win big');
    if (c.pon) btn({ type: 'pon' }, 'ポン'); if (c.kan) btn({ type: 'kan' }, 'カン');
    c.chi.forEach((x, i) => btn({ type: 'chi', index: i }, 'チー' + (c.chi.length > 1 ? ' ' + x.use.map(t => MJ.img(t >> 2)).join('') : '')));
    btn({ type: 'pass' }, '見送る');
  }
  $('acts').innerHTML = B.join('');
  coach(h, o, on); if (!veil) panel();
}
// 手前に描いた手牌の位置に、押せる領域を重ねる
function place() {
  if (!table) { $('hand').className = 'flat'; return; }
  for (const r of table.rects()) { const b = $('hand').querySelector(`[data-t="${r.id}"]`); if (b) { const e = Math.max(0, 56 - r.h) / 2; b.style.cssText = `left:${r.x}px;top:${r.y - e}px;width:${r.w}px;height:${r.h + 2 * e}px;--e:${e}px`; } }
}
function coach(h, o, on) {
  const s = g.s; let title = '', body = [], warn = [];
  if (!playing) { $('coach').innerHTML = ''; return; }
  if (sel != null && o) {
    const v = MJ.previewDiscard(g, ME, sel); title = `{{${sel >> 2}}}を切ると`;
    body.push(`${v.text}。${v.accept.length ? `${v.sh ? '進む牌' : '待ち'}: ${v.accept.slice(0, 9).map(a => `{{${a.k}}}`).join('')} 残り${v.count}枚` : ''}`);
    if (v.danger) (v.danger.d >= 7 ? warn : body).push(v.danger.d === 0 ? 'リーチした人には安全な牌です。' : v.danger.d >= 7 ? 'リーチした人に当たるかもしれない牌です。' : `リーチした人には比較的安全です（${v.danger.why}）。`);
    if (set.tap === 'two' && !v.danger) body.push('もう一度押すと捨てます。');
  } else if (h) {
    if (on) { title = h.title; if (set.hint === 'full' || peek) body = h.body; warn = h.warn; }
    else { title = o ? 'あなたの番' : '鳴けます'; }
  } else {
    const w = s.players[ME].hand.length % 3 === 1 ? g.waits(ME) : [];
    title = s.phase === 'turn' && s.turn !== ME ? `${MJ.NAMES[s.turn]}の番` : s.phase === 'turn' ? 'リーチ中' : '';
    if (w.length && set.hint !== 'off') { body.push(`テンパイ。待ちは${w.map(k => `{{${k}}}`).join('')}`); if (g.furiten(ME, w)) warn.push('フリテンなのでロンはできません。自分で引けばあがれます。'); }
  }
  $('coach').innerHTML = `<div><h2>${fmt(title)}</h2>${warn.map(b => `<p class="warn">${fmt(b)}</p>`).join('')}${body.map(b => `<p>${fmt(b)}</p>`).join('')}${h && !on ? '<button class="link" id="peek">ヒントを見る</button>' : ''}</div>`;
}
let nearCache = [null, ''];
function near() {
  const s = g.s; if (!playing || s.phase === 'gameEnd') return null;
  const key = s.players[ME].hand.join() + s.players[ME].melds.length + '|' + s.pos + s.last?.id + s.round; if (nearCache[1] !== key) nearCache = [MJ.yakuProgress(g, ME), key];
  return nearCache[0];
}
let panelKey = '';
function panel() {
  document.querySelectorAll('nav [data-tab]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tab === tab); });
  const n = tab === 'near' ? near() : null, topics = tab === 'rule' && playing ? MJ.sceneTopics(g) : [];
  const key = tab + yakuSel + playing + set.num + (n ? nearCache[1] : '') + topics; if (key === panelKey) return;
  const keepTop = panelKey.startsWith(tab) ? $('pbody').scrollTop : 0; panelKey = key;
  let H = '';
  const han = n => n >= 13 ? '役満' : n + '翻';
  if (tab === 'near' && n) {
    const slots = 14 - 3 * g.s.players[ME].melds.length;
    H = n.list.map(e => { const y = MJ.YAKU[e.id], use = e.keep.flatMap((c, k) => Array(c).fill(k)); return `<button class="y" data-y="${e.id}" aria-pressed="${yakuSel === e.id}"><span class="h"><b>${y.name}</b><i>${y.read}</i><em>${han(e.han)}</em></span><span class="row">${use.map(k => MJ.img(k)).join('')}${'<s></s>'.repeat(Math.max(0, slots - use.length))}</span><span>${e.dist ? `あと${e.dist}枚。` : '完成。'}${y.desc}${y.han[1] ? '' : '鳴くと消える。'}</span></button>`; }).join('') || '<p>まだ近い役はない。連番とペアを増やす。</p>';
  } else if (tab === 'yaku') {
    const all = Object.entries(MJ.YAKU), hs = [1, 2, 3, 6, 13], first = ['riichi', 'tanyao', 'haku', 'hatsu', 'chun', 'tsumo', 'pinfu', 'chiitoi', 'honitsu', 'toitoi'];
    H = `<p class="jump">${hs.map(h => `<button data-jump="${h}">${han(h)}</button>`).join('')}</p><p class="tag">●は最初に覚える役。右は鳴いたときの翻。</p>` + hs.map(h => `<h3 id="han${h}">${han(h)}</h3>` + all.filter(([, y]) => y.han[0] === h).map(([i, y]) => `<div class="y"><span class="h"><b>${first.includes(i) ? '●' : ''}${y.name}</b><i>${y.read}</i><em>${y.han[1] ? (h === 13 ? '鳴ける' : `鳴き${y.han[1]}翻`) : '鳴けない'}</em></span>${y.ex ? `<span class="row">${MJ.parseTiles(y.ex).map(k => MJ.img(k)).join('')}</span>` : ''}<span>${y.desc}${y.tip}</span></div>`).join('')).join('');
  } else if (tab === 'rule') {
    const R = MJ.RULES.slice().sort((a, b) => topics.includes(b[0]) - topics.includes(a[0]));
    H = R.map((q, i) => `${i === topics.length && i ? '<hr>' : ''}<h3>${q[1]}</h3><p>${fmt(q[2])}</p>`).join('');
  }
  $('pbody').innerHTML = H; $('pbody').scrollTop = keepTop;
}

// ---- 画面 ----
const modal = (html, cls = '') => { $('modal').className = cls; $('modal').innerHTML = `<div role="dialog">${html}</div>`; $('modal').hidden = false; $('app').classList.add('cover'); if (!cls) $('modal').querySelector('.go')?.focus({ preventScroll: true }); $('modal').scrollTop = 0; };
const closeModal = () => { FX.stop(); $('modal').hidden = true; $('modal').innerHTML = ''; $('app').classList.remove('cover'); };
const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-set="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${set[k] === v}">${l}</button>`).join('')}</div>`;
const fields = game => (game ? `<div class="f"><span>相手</span>${seg('level', LV.map((l, i) => [i, l]))}</div><div class="f"><span>長さ</span>${seg('length', Object.entries(LEN))}</div>` : '') +
  `<div class="f"><span>ヒント</span>${seg('hint', [['full', '理由も'], ['light', '結論だけ'], ['off', 'なし']])}</div>` +
  (game ? '' : `<div class="f"><span>牌の数字</span>${seg('num', [[false, 'なし'], [true, 'つける']])}</div><div class="f"><span>捨て方</span>${seg('tap', [['two', '2回押す'], ['one', '1回押す']])}</div><div class="f"><span>速さ</span>${seg('speed', [[0, 'ゆっくり'], [1, 'ふつう'], [2, 'はやい']])}</div><div class="f"><span>音楽</span>${seg('bgm', [[0, 'なし'], [1, '小さめ'], [2, 'ふつう']])}</div><div class="f"><span>効果音</span>${seg('se', [[0, 'なし'], [1, 'あり']])}</div><div class="f"><span>演出</span>${seg('fx', [[0, 'なし'], [1, 'ひかえめ'], [2, 'あり']])}</div>`);
let view = null;
const tall = matchMedia('(max-aspect-ratio: 62/100)'); // 縦長のスマホでは役の欄を常に表示
const roomy = matchMedia('(min-aspect-ratio: 1/1) and (min-height: 501px)'); // PCなどでも常に表示
const sheet = on => { $('panel').classList.toggle('open', on); $('app').classList.toggle('sheet', on); };
// 全画面モード: 卓と手牌と操作ボタンだけを残す。端末が対応していれば画面全体にも広げる（できなくても表示は切り替わる）
const full = on => {
  $('app').classList.toggle('full', on); if (on) yakuSel = null; paint();
  try { (on ? document.documentElement.requestFullscreen?.() : document.fullscreenElement && document.exitFullscreen())?.catch?.(() => {}); } catch {}
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('app').classList.contains('full')) full(false); });
const shut = () => { sheet(false); if (innerWidth > innerHeight) { set.panel = false; store('mj.set', set); } };
function showStart() {
  token++; wake = null; playing = false; $('app').classList.add('idle'); sel = yakuSel = null; view = showStart;
  for (let seed = 20; seed < 40 && (seed === 20 || !/turn|call/.test(g.s.phase)); seed++) { // 背景用に少し進めた卓
  g = new MJ.Game({ seed, levels: [1, 1, 1, 1] });
  for (let i = 0; i < 400 && g.remaining > 26 && /turn|call/.test(g.s.phase); i++) g.s.phase === 'turn' ? g.act(g.s.turn, MJ.AI.turn(g, g.s.turn)) : [0, 1, 2, 3].forEach(p => g.s.phase === 'call' && g.s.calls[p] && !g.s.resp[p] && g.respond(p, MJ.AI.call(g, p)));
  }
  draw(); startCard();
}
function startCard() {
  const sv = load('mj.save');
  modal(`<h1 class="name">麻雏<small lang="zh-Latn">-má chú-</small></h1><p class="read">マーチュー｜はじめての麻雀</p>${fields(true)}<div class="do"><button class="go" data-do="new">始める</button>${sv ? `<button data-do="resume">続きから（${esc(new MJ.Game({ saved: sv }).roundName())}）</button>` : ''}<button data-do="learn">基本を読む</button></div><p class="tag by">作者 Genzaburo Komoda</p>`, 'start');
}
const learn = () => { view = learn; modal(`<h2>麻雀の基本</h2><p>14枚をこの形にそろえます。3枚組を4つと、同じ牌を2枚。</p><div class="row show">${['234m', '567p', '789s', '777z', '55p'].map(a => MJ.parseTiles(a).map(k => MJ.img(k)).join('')).join('<u></u>')}</div><p>自分の番では1枚引いて、いらない牌を1枚捨てるだけ。</p><p>あと1枚になったら「リーチ」を押します。鳴かずにリーチまで進めれば、役を知らなくてもあがれます。</p><p>三角の印がついた牌が、おすすめの捨て牌です。</p><div class="do"><button class="go" data-do="new">始める</button><button data-do="back">戻る</button></div>`); };
const menu = () => { view = menu; modal(`<h2>設定</h2>${fields(false)}<div class="do"><button class="go" data-do="close">対局に戻る</button><button data-do="title">中断する</button></div><p class="tag">作者: Genzaburo Komoda<br>音楽: 雀鬼の巣窟 / Janki’s Lair（<a href="https://tnosite.com/" target="_blank" rel="noopener">みんなの創作支援サイトTスタ</a>）<br>牌の絵: FluffyStuff（CC0）　書体: 解星 特ミン、Noto Serif SC</p>`); };
const scoreRows = (r, now) => `<div class="sc">${g.ranking().map(({ p }) => { const d = r ? r.delta[p] : 0; return `${seat(p)}<span>${MJ.NAMES[p]}</span><b class="${d > 0 ? 'up' : 'dn'}">${d ? (d > 0 ? '+' : '−') + Math.abs(d).toLocaleString() : ''}</b><span>${g.s.scores[p].toLocaleString()}</span>`; }).join('')}</div>`;
let counted = null;
function showResult() {
  view = showResult; const r = g.s.result; let H;
  if (r.type === 'draw') H = `<h2>流局</h2><p>引く牌がなくなりました。${r.tenpai.length ? `あと1枚だったのは、${r.tenpai.map(p => MJ.NAMES[p]).join('、')}。` : '全員あと1枚には届いていません。'}</p>${r.tenpai.includes(ME) ? `<p>あなたの待ちは${fmt(r.waits[ME].map(k => `{{${k}}}`).join(''))}でした。</p>` : ''}`;
  else {
    const e = r.eval, who = MJ.NAMES[r.winner];
    H = `<h2>${who}の${r.from == null ? 'ツモ' : 'ロン'}</h2><p>${r.from == null ? '自分で引いた' : `${MJ.NAMES[r.from]}が捨てた`}${fmt(`{{${r.tile >> 2}}}`)}で完成。${r.from === ME ? '振り込み。' : ''}</p>
    <div class="row show">${r.hand.map(t => MJ.img(t >> 2)).join('')}<u></u>${MJ.img(r.tile >> 2)}${r.melds.map(m => '<u></u>' + m.tiles.slice().sort((a, b) => a - b).map(t => MJ.img(t >> 2)).join('')).join('')}</div>
    <ul class="yl">${e.yaku.map(y => `<li><b>${MJ.YAKU[y.id].name} <i>${MJ.YAKU[y.id].read}</i></b><span>${MJ.YAKU[y.id].desc}</span><em>${y.han >= 13 ? '役満' : y.han + '翻'}</em></li>`).join('')}${e.dora ? `<li><b>ドラ</b><span>持っているだけで増えるおまけ</span><em>${e.dora}翻</em></li>` : ''}${e.ura ? `<li><b>裏ドラ</b><span>リーチした人だけのおまけ</span><em>${e.ura}翻</em></li>` : ''}</ul>
    ${e.yakuman ? '' : `<p class="sum">合計${e.han}翻${e.han < 5 ? `・${e.fu}符` : ''}</p>`}${r.limit ? `<div class="lim">${r.limit}</div>` : ''}<div class="pts">${r.points.toLocaleString()}点</div>${r.honba || r.sticks ? `<p class="tag">${r.honba ? `${r.honba}本場の${r.honba * 300}点を含みます。` : ''}${r.sticks ? `ほかにリーチの供託${r.sticks * 1000}点を受け取ります。` : ''}</p>` : ''}`;
  }
  modal(H + scoreRows(r) + `<div class="do"><button class="go" data-do="next">${r.over ? '終局' : '次の局'}</button></div>`);
  if (counted !== r) { counted = r; r.type === 'win' ? FX.count(r, r.winner === ME) : se('even'); }
}
function showFinal() {
  view = showFinal; const rk = g.ranking(), me = rk.findIndex(r => r.p === ME);
  modal(`<h1>${me + 1}位</h1>${scoreRows()}<div class="do"><button class="go" data-do="new">もう一度</button><button data-do="titleEnd">終わる</button></div>`);
}
const tapTile = t => { const o = g.turnOptions(ME); if (!myTurn() || !o.discards.includes(t)) return; if (set.tap === 'one' || sel === t) human({ type: 'discard', tile: t }); else { sel = t; se('tap'); paint(); $('hand').querySelector(`[data-t="${t}"]`)?.focus({ preventScroll: true }); } };
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if (!d.t && !d.a) se('click');
  if (d.t) tapTile(+d.t);
  else if (d.a) { if (wake) { human(JSON.parse(d.a)); paint(); } }
  else if (d.tab) { const p = $('panel'); if (view === menu && !$('modal').hidden) closeModal(); const on = tall.matches || roomy.matches || !(p.classList.contains('open') && tab === d.tab); tab = d.tab; sheet(on); if (innerWidth > innerHeight) { set.panel = on; store('mj.set', set); } paint(); }
  else if (d.jump) $('han' + d.jump).scrollIntoView();
  else if (d.y) { yakuSel = yakuSel === d.y ? null : d.y; paint(); }
  else if (d.set) { set[d.set] = JSON.parse(d.v); store('mj.set', set); SD.apply(); if (d.set === 'num') { MJ.art.make(set.num); table?.skin(); panelKey = ''; } draw(); if (view === showStart) startCard(); else view?.(); }
  else if (b.id === 'peek') { peek = true; paint(); }
  else if (b.id === 'closePanel') shut();
  else if (b.id === 'full' || b.id === 'unfull') full(b.id === 'full');
  else if (b.id === 'menu') { if ($('modal').hidden) menu(); }
  else if (d.do === 'new') begin();
  else if (d.do === 'resume') begin(load('mj.save'));
  else if (d.do === 'learn') learn();
  else if (d.do === 'next') human(true);
  else if (d.do === 'close') { closeModal(); if (g.s.phase === 'roundEnd') showResult(); }
  else if (/back|title/.test(d.do)) showStart();
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (view === menu) closeModal(); $('app').classList.contains('full') ? full(false) : shut(); }
  if (e.key === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && $('modal').hidden) full(!$('app').classList.contains('full'));
  if (/^Arrow(Left|Right)$/.test(e.key) && document.activeElement.dataset.t) { const a = [...$('hand').children], i = a.indexOf(document.activeElement) + (e.key === 'ArrowLeft' ? -1 : 1); a[i]?.focus(); }
});

async function boot(data) {
  try { await Promise.race([Promise.all([700, 800].map(w => document.fonts.load(w + ' 40px "Kaisei Tokumin"', '東南西北一二三四局本場0123456789'))), sleep(4000)]); } catch {}
  await MJ.art.load(); MJ.art.make(set.num);
  try { table = new MJ.Table($('cv')); table.onfit = place; } catch (e) { console.warn(e); $('stage').insertAdjacentHTML('beforeend', '<p style="color:#fff;padding:70px 20px;text-align:center">この端末では3D表示を使えません。WebGLを有効にすると卓が表示されます。</p>'); }
  if (data?.save) begin(data.save); else showStart();
}
boot({});
globalThis.__mj = { get g() { return g; }, get table() { return table; } };
}
