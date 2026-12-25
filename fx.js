// 演出。強さ: 2=あり 1=ひかえめ 0=なし。点滅はさせない。「動きを減らす」設定の端末ではひかえめまでにする
{
const MJ = globalThis.MJ, $ = i => document.getElementById(i), sleep = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)');
let sheet = 0;
const put = (cls, html, ms) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; $('fx').append(e); if (ms) setTimeout(() => e.remove(), ms); return e; };
const F = MJ.fx = {
  set: null,
  get lv() { return Math.min(F.set.fx, calm.matches ? 1 : 2); },
  shake(px = 7) { if (F.lv > 1) $('cv').animate([0, -1, .8, -.6, .35, 0].map((k, i) => ({ transform: `translate(${k * px}px,${(i % 2 ? .5 : -.4) * k * px}px)` })), { duration: 340, easing: 'ease-out' }); },
  // 卓を横切る帯に大きな文字。揺れは音の一撃に合わせる
  async cut(text, who, kind, ms = 950) { put('cut ' + kind, `<b>${[...text].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b><span>${who}</span>`, ms); const hit = /riichi/.test(kind) ? 280 : kind === 'win' ? 340 : 200; setTimeout(() => F.shake(kind === 'win' ? 14 : 8), hit); await sleep(ms - 120); },
  // リーチ中のツモ: 伏せた牌をめくる
  async flip(k, hit) {
    const e = put('flip', `<div class="card"><s></s>${MJ.img(k)}</div>`); MJ.sound.play('beat'); await sleep(620);
    e.classList.add('open'); MJ.sound.play('flip', {}, .12); await sleep(hit ? 420 : 460);
    if (hit) { e.classList.add('hit'); await sleep(260); } e.classList.add('gone'); setTimeout(() => e.remove(), 260); await sleep(hit ? 60 : 160);
  },
  // 結果: 役を1つずつ出し、点数を回し、満貫以上は大きく押す。mine: 自分のあがり
  async count(r, mine) {
    const id = ++sheet, m = $('modal'), live = () => id === sheet && !m.hidden, li = [...m.querySelectorAll('.yl li')], lim = m.querySelector('.lim'), pts = m.querySelector('.pts'), rest = [...m.querySelectorAll('.sum,.pts,.tag,.sc,.lim')], v = r.points;
    if (F.lv < 2 || !pts) return; const fast = mine ? 1 : .6; [...li, ...rest].forEach(e => e.classList.add('wait'));
    const show = e => { if (!e) return; e.classList.remove('wait'); e.classList.add('in'); if (m.scrollHeight > m.clientHeight) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    const end = () => { [...li, ...rest].forEach(e => e.classList.remove('wait')); pts.textContent = v.toLocaleString() + '点'; };
    m.onclick = e => { if (!e.target.closest('button') && id === sheet) { sheet++; end(); } }; // 押すと最後まで飛ばす
    await sleep(300 * fast); for (let i = 0; i < li.length; i++) { if (!live()) return; show(li[i]); MJ.sound.play('count', { n: i }); await sleep(400 * fast); }
    if (!live()) return; show(m.querySelector('.sum')); show(pts); MJ.sound.play('roll'); const t0 = performance.now(), D = 640;
    for (let f = 0; f < 1;) { if (!live()) return; f = Math.min(1, (performance.now() - t0) / D); pts.textContent = (Math.round(v * f ** 2 / 100) * 100).toLocaleString() + '点'; await sleep(33); }
    pts.textContent = v.toLocaleString() + '点'; pts.classList.add('land'); MJ.sound.duck(1900); MJ.sound.play('crit'); setTimeout(() => F.shake(13), 90); const n = r.eval.yakuman ? 3 : r.limit === '満貫' ? 1 : r.limit ? 2 : 0;
    if (lim) { await sleep(420); if (!live()) return; show(lim); MJ.sound.play('crit', { n }); MJ.sound.play('stamp', { n }, .06); F.shake(6 + n * 4); }
    await sleep(260); if (live()) rest.forEach(show);
  },
  stop() { sheet++; $('modal').onclick = null; },
};
}
