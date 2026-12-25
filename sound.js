// 音。効果音はすべてその場で合成する（牌どうしの当たる音・太鼓・琴・鉦）。音楽は bgm.mp3 を繰り返す
{
const MJ = globalThis.MJ; let ac = null, bus = null, bgm = null, bg = null, last = {};
const noise = new WeakMap();
const N = c => { if (!noise.has(c)) { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } noise.set(c, b); } return noise.get(c); };
const env = (c, out, t, v, d, a = .001) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
const tone = (c, out, t, f, v, d, type = 'sine', to, a) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d * .5); o.connect(env(c, out, t, v, d, a)); o.start(t); o.stop(t + d + .1); };
const hiss = (c, out, t, f, q, v, d, a, to, type = 'bandpass') => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = N(c); s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b); b.connect(env(c, out, t, v, d, a)); s.start(t, (f % 7) / 10); s.stop(t + d + (a || 0) + .1); };
// 牌: 硬い樹脂の短い響き＋マットに伝わる低い音
const tile = (c, o, t, f = 1900, v = 1) => { v *= 2.1; [[1, .3, .05], [1.73, .17, .03], [2.61, .09, .018]].forEach(([m, a, d]) => tone(c, o, t, f * m, a * v, d)); hiss(c, o, t, f * 1.4, .9, .5 * v, .014); tone(c, o, t, 230, .42 * v, .075, 'sine', 140); };
const taiko = (c, o, t, v = 1, f = 150) => { tone(c, o, t, f, .95 * v, .6, 'sine', f * .4); hiss(c, o, t, 420, .7, .5 * v, .05); };
const koto = (c, o, t, f, v = 1) => { tone(c, o, t, f, .26 * v, .9, 'triangle'); tone(c, o, t, f * 2, .09 * v, .4); tone(c, o, t, f * 3.01, .04 * v, .2); };
const kane = (c, o, t, f, v = 1) => [[1, .13, 1.5], [2.76, .06, .8], [5.4, .03, .35]].forEach(([m, a, d]) => tone(c, o, t, f * m, a * v, d));
const rush = (c, o, t, d, v = 1) => hiss(c, o, t, 300, .8, .3 * v, .12, d, 3800);
// 捨て牌: 硬い牌を打ちつける「カッ」。高く短く、低い響きはごくわずか
const hard = (c, o, t, f, v) => { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 1100; h.connect(o); [[1, .42, .05], [1.48, .34, .036], [2.17, .22, .022], [3.1, .12, .012]].forEach(([m, a, d]) => tone(c, h, t, f * m, a * v, d, 'sine', 0, .0004)); hiss(c, h, t, 6200, .7, 1.1 * v, .008, .0003); hiss(c, h, t + .012, 4300, 1.4, .35 * v, .008, .0003); tone(c, o, t, 900, .07 * v, .014, 'sine', 0, .0008); };
// 打撃の胴: 卓を打つ重い低音。短く止めて、連続しても濁らないようにする
const body = (c, o, t, v) => { tone(c, o, t, 185, .95 * v, .17, 'sine', 68, .001); tone(c, o, t, 330, .6 * v, .075, 'triangle', 150, .0008); hiss(c, o, t, 520, .7, .9 * v, .035, .0005, 180, 'lowpass'); };
// 金属: 倍音のそろわない硬い響き。scrape は刃を抜く「シャッ」
const metal = (c, o, t, f, v, d = 1.1) => [[1, .3, 1], [1.41, .24, .8], [2.09, .22, .62], [2.83, .17, .45], [3.97, .13, .3], [5.63, .09, .2]].forEach(([m, a, k]) => { tone(c, o, t, f * m, a * v, d * k); tone(c, o, t, f * m * 1.004, a * v * .6, d * k * .9); });
const scrape = (c, o, t, d, v) => { hiss(c, o, t, 2400, 5, v, .07, d, 8200); hiss(c, o, t, 3700, 9, .8 * v, .07, d, 10500); };
// 音割れ: 入力を大きく歪ませ、段を粗くしてざらつかせる。音量は出口で一定に抑える
const crush = (c, out, drive, vol, steps = 14) => { const g = c.createGain(), w = c.createWaveShaper(), h = c.createBiquadFilter(), l = c.createBiquadFilter(), v = c.createGain(), k = new Float32Array(4097); for (let i = 0; i < 4097; i++) k[i] = Math.round(Math.tanh((i / 2048 - 1) * 3.2) * steps) / steps; w.curve = k; g.gain.value = drive; h.type = 'highpass'; h.frequency.value = 70; l.type = 'lowpass'; l.frequency.value = 9500; v.gain.value = vol; g.connect(w); w.connect(h); h.connect(l); l.connect(v); v.connect(out); return g; };
// うなり上がる音「キュイーン」
const siren = (c, o, t, f, to, d, v) => [1, 1.007, 1.5].forEach((m, i) => { const q = c.createOscillator(), e = c.createGain(), lfo = c.createOscillator(), dp = c.createGain(); q.type = i === 2 ? 'square' : 'sawtooth'; q.frequency.setValueAtTime(f * m, t); q.frequency.exponentialRampToValueAtTime(to * m, t + d * .72); lfo.frequency.value = 17; dp.gain.value = to * .035; lfo.connect(dp); dp.connect(q.frequency); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(v * (i === 2 ? .45 : 1), t + d * .3); e.gain.setValueAtTime(v * (i === 2 ? .45 : 1), t + d * .8); e.gain.exponentialRampToValueAtTime(.0001, t + d); q.connect(e); e.connect(o); for (const n of [q, lfo]) { n.start(t); n.stop(t + d + .05); } });
// 歪んだ和音の一撃
const stab = (c, o, t, f, d, v) => [1, 1.5, 2, 3.004].forEach((m, i) => tone(c, o, t, f * m, v / (1 + i * .4), d, 'sawtooth', 0, .003));
const P = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99, 880, 1046.5, 1174.66]; // 音楽とぶつかりにくい五音音階
// 捨て牌の「ドン」: 太く沈む低音。小さなスピーカーでも聞こえるよう、少し歪ませて倍音を足す
const don = (c, o, t, v) => { const d = crush(c, o, 1.1, .62 * v, 60); tone(c, d, t, 165, 1.1, .34, 'sine', 58, .0015); tone(c, d, t, 248, .5, .16, 'triangle', 96, .001); hiss(c, d, t, 420, .7, .8, .06, .001, 140, 'lowpass'); };
// 小石どうしが当たる「チッ」: 倍音のそろわない高い響きがごく短く鳴る。毎回わずかに高さを変え、機械的に聞こえないようにする
const stone = (c, o, t, f, v) => { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 2200; h.connect(o); [[1, .5, .03], [1.37, .42, .024], [1.93, .36, .017], [2.41, .2, .011]].forEach(([m, a, d]) => tone(c, h, t, f * m, a * v, d, 'sine', 0, .0002)); hiss(c, h, t, 7800, 1.1, .9 * v, .005, .0002); tone(c, o, t, f * .43, .1 * v, .012, 'sine', 0, .0004); };
const kachi = (c, o, t, v, f = 3900, n = 1, gap = .065) => { const w = c instanceof OfflineAudioContext ? 1 : .97 + Math.random() * .06; for (let i = 0; i < n; i++) stone(c, o, t + i * gap, f * w, v); };
// 琴の短い節。up: 音階を何段上げるか、mul: 音の高さの倍率
const phrase = (c, o, t, up, v, mul = 1) => [4, 6, 7, 9].forEach((n, i) => koto(c, o, t + i * .07, P[n + up] * mul, v));
const SE = {
  draw: (c, o, t, x) => { const v = x.me ? .55 : .2; hiss(c, o, t, 2600, 1.2, .1 * v, .05, .03, 1500); tile(c, o, t + .06, 2350, v * .7); },
  discard: (c, o, t, x) => { const v = x.me ? 1 : .62; don(c, o, t, v); kachi(c, o, t + .004, 1.7 * v, 3700); },
  tap: (c, o, t) => kachi(c, o, t, 1.8, 4200),
  click: (c, o, t) => tone(c, o, t, 820, .3, .05),
  ask: (c, o, t) => phrase(c, o, t, 0, .75), // 鳴くかどうかを選ぶとき
  chi: (c, o, t) => kachi(c, o, t, 1.35, 3800, 3), // チーとポンは同じ音を短く3連、カンは4連
  pon: (c, o, t) => kachi(c, o, t, 1.35, 3800, 3),
  kan: (c, o, t) => kachi(c, o, t, 1.35, 3800, 4),
  chance: (c, o, t) => { phrase(c, o, t, 0, .75); phrase(c, o, t + .16, 1, .7); phrase(c, o, t + .32, 1, .62, 2); kane(c, o, t + .53, P[9], .5); }, // リーチ・ツモができるとき: 同じ節を3段に重ねて上げる
  riichi: (c, o, t, x) => {
    if (x.me) { // 自分のリーチ: あがりの音を短く軽くしたもの。一撃は1回だけ
      const d = crush(c, o, 2.4, .3);
      siren(c, d, t, 240, 1180, .34, .24); hiss(c, d, t, 400, .6, .3, .07, .24, 5600);
      taiko(c, d, t + .28, 1.1, 130); stab(c, d, t + .28, 146.83, .42, .4); hiss(c, d, t + .28, 4200, .4, .6, .34);
      [4, 6, 7].forEach((n, i) => koto(c, o, t + .34 + i * .07, P[n], .8)); kane(c, o, t + .48, P[7], .45); return;
    }
    const k = .56, d = crush(c, o, 1.7, .3 * k);
    scrape(c, o, t, .24, .5 * k); // 刃を抜く
    taiko(c, d, t + .28, .7, 118); hiss(c, d, t + .28, 2600, .5, .5, .16); body(c, o, t + .28, .25 * k); // 重い一撃
    metal(c, o, t + .28, 587.33, .62 * k, 1.9); metal(c, o, t + .285, 1318, .5 * k, 1.5); // 鋼の響き
    metal(c, o, t + .5, 1976, .22 * k, 1);
  },
  beat: (c, o, t) => { taiko(c, o, t, .5, 95); taiko(c, o, t + .2, .32, 85); },
  flip: (c, o, t) => tile(c, o, t, 1450, .8),
  win: (c, o, t) => {
    const d = crush(c, o, 2.8, .35);
    siren(c, d, t, 240, 1560, .42, .3); hiss(c, d, t, 400, .6, .45, .08, .3, 6500);
    taiko(c, d, t + .34, 1.5, 120); stab(c, d, t + .34, 146.83, .5, .5); hiss(c, d, t + .34, 4200, .4, .9, .6);
    [0, .13, .26].forEach((k, i) => { taiko(c, d, t + .72 + k, .8 + i * .2, 160); stab(c, d, t + .72 + k, [174.61, 196, 293.66][i], i === 2 ? 1 : .12, .5); });
    hiss(c, d, t + .98, 5200, .4, .8, 1); siren(c, d, t + .98, 587, 1174.66, .8, .16);
    [4, 6, 7, 9, 10].forEach((n, i) => { koto(c, o, t + .74 + i * .07, P[n], 1.1); kane(c, o, t + .98 + i * .05, P[n], .45); });
  },
  other: (c, o, t) => { const d = crush(c, o, 1.9, .27); siren(c, d, t, 300, 760, .26, .22); taiko(c, d, t + .2, 1.1, 120); stab(c, d, t + .2, 130.81, .6, .42); hiss(c, d, t + .2, 3000, .4, .55, .45); kane(c, o, t + .22, P[1], .8); },
  hit: (c, o, t) => { taiko(c, o, t, 1, 120); tone(c, o, t, 196, .22, .8, 'triangle', 131); tone(c, o, t + .02, 233, .14, .7, 'triangle', 156); },
  count: (c, o, t, x) => { tile(c, o, t, 2100, .5); koto(c, o, t, P[Math.min(10, 2 + (x.n || 0))], .95); },
  roll: (c, o, t) => { for (let i = 0; i < 11; i++) tile(c, o, t + i * .055, 2300 + i * 45, .22 + i * .02); },
  crit: (c, o, t, x) => { // 点数が決まるとき: 刃で斬る音に重低音を重ねる。n が大きいほど重い
    const n = x.n || 0, d = crush(c, o, 2.4, n ? .16 : .36, 12), h = t + .09; scrape(c, d, t, .08, 1.1); hiss(c, d, h, 6200, .4, 4.5, .2, .0005, 1000); tone(c, d, h, 1700, .7, .12, 'sawtooth', 130, .0005);
    metal(c, o, h, 1318, n ? .16 : .22, .7); const b = crush(c, o, 2.6, n ? .34 : .95, 40);
    tone(c, b, h, 170, 1.5, .95 + n * .1, 'sine', 38, .001); tone(c, b, h, 82, 1.2, 1.15, 'sine', 41, .003); tone(c, b, h, 164, .5, .5, 'triangle', 62, .002); hiss(c, b, h, 300, .7, 1.4, .2, .001, 80, 'lowpass');
  },
  stamp: (c, o, t, x) => { const n = x.n || 1; taiko(c, o, t, 1.1); if (n > 1) { taiko(c, o, t + .16, .8, 170); taiko(c, o, t + .3, 1, 140); } hiss(c, o, t, 5600, .5, .16 + n * .05, .8); [5, 7, 9, 10].slice(0, 2 + n).forEach((k, i) => { koto(c, o, t + .05 + i * .06, P[k], 1); kane(c, o, t + .05 + i * .06, P[k], .5); }); },
  even: (c, o, t) => { koto(c, o, t, P[3], .8); koto(c, o, t + .2, P[1], .8); koto(c, o, t + .4, P[0], .9); },
};
const LV = [0, .1, .2];
function chain(c, dest) { // 軽い残響をつけて一か所にまとめる
  const g = c.createGain(), l = c.createDynamicsCompressor(), r = c.createConvolver(), w = c.createGain(), n = c.sampleRate * .7 | 0, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let s = 11 + ch; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * (1 - i / n) ** 4; } }
  r.buffer = b; w.gain.value = .14; g.gain.value = .75; l.threshold.value = -12; l.ratio.value = 6; g.connect(l); g.connect(r); r.connect(w); w.connect(l);
  // 出口: 0.8 までは素通しし、それより大きい分だけ滑らかに抑えて 1 を超えないようにする
  const h = c.createGain(), k = c.createWaveShaper(), y = new Float32Array(8193); for (let i = 0; i < 8193; i++) { const x = (i / 4096 - 1) * 4, a = Math.abs(x); y[i] = Math.sign(x) * (a < .8 ? a : .8 + .18 * Math.tanh((a - .8) / .5)); } h.gain.value = .25; k.curve = y; l.connect(h); h.connect(k); k.connect(dest); return g;
}
const S = MJ.sound = {
  set: null, SE,
  play(name, x = {}, delay = 0) {
    if (!ac || ac.state !== 'running' || !S.set.se || document.hidden) return;
    const t = ac.currentTime + .005 + delay; if (last[name] && t - last[name] < .03 && t >= last[name]) return; last[name] = t;
    let out = bus; if (x.pan) { out = ac.createStereoPanner(); out.pan.value = x.pan; out.connect(bus); }
    SE[name](ac, out, t, x);
  },
  // 最初の操作で呼ぶ（ブラウザは操作の前に音を鳴らせない）
  async unlock() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = chain(ac, ac.destination); bg = ac.createGain(); bg.gain.value = 0; bg.connect(ac.destination); } catch { ac = null; return; } S.loadBgm(); }
    if (ac.state !== 'running') await ac.resume().catch(() => {}); S.apply();
  },
  async loadBgm() {
    if (bgm || !S.set.bgm || !ac) return; bgm = new Audio(); bgm.loop = true;
    try { const r = await fetch('bgm.mp3'); if (!r.ok) throw r.status; bgm.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); ac.createMediaElementSource(bgm).connect(bg); } catch (e) { console.warn('音楽を読み込めません', e); bgm = null; return; }
    S.apply();
  },
  level(v, sec = .6) { if (ac) { const g = bg.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, sec / 3); } },
  apply() { if (!ac) return; if (S.set.bgm && !bgm) return S.loadBgm(); if (!bgm?.src) return; if (S.set.bgm && !document.hidden) { bgm.play().catch(() => {}); S.level(LV[S.set.bgm]); } else { S.level(0, .1); bgm.pause(); } },
  duck(ms) { if (!S.set.bgm) return; S.level(LV[S.set.bgm] * .25, .15); clearTimeout(S.dk); S.dk = setTimeout(() => S.set.bgm && S.level(LV[S.set.bgm], 1.5), ms); },
  // 確認用: 1つの効果音を書き出す
  async render(name, x = { me: true, n: 2 }) { const c = new OfflineAudioContext(2, 44100 * 2.5, 44100); SE[name](c, chain(c, c.destination), .01, x); return (await c.startRendering()).getChannelData(0); },
  get state() { return { ctx: ac?.state, bgm: bgm ? { t: bgm.currentTime, paused: bgm.paused, err: bgm.error?.code } : null, gain: bg?.gain.value }; },
};
document.addEventListener('visibilitychange', () => { if (ac) { document.hidden ? ac.suspend() : ac.resume(); S.apply(); } });
}
