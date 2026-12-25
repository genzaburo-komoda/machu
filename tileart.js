// 牌の画像を作る。図柄は tiles.js（伝統的な絵柄）、白は無地
(() => {
const MJ = globalThis.MJ, W = 240, H = 326;
const pic = s => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); });
let pics = null;
function draw(k, num) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  if (pics[k]) {
    const h = 284, w = h * .75; x.drawImage(pics[k], (W - w) / 2, (H - h) / 2, w, h);
    if (k > 26 && k < 31) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#1b1a19'; x.fillRect(0, 0, W, H); } // 風牌は墨色
    x.globalCompositeOperation = 'destination-over';
  }
  x.fillStyle = '#efe8d8'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  if (num && k < 27) { x.fillStyle = '#efe8d8'; x.fillRect(0, 0, 48, 54); x.fillStyle = '#4a4138'; x.font = '700 44px "Kaisei Tokumin",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k % 9 + 1, 27, 31); }
  return c;
}
MJ.art = { urls: [], cv: [],
  async load() { pics = await Promise.all(MJ.TILE_SVG.map(s => s ? pic(s) : null)); },
  make(num) { this.cv = Array.from({ length: 34 }, (_, k) => draw(k, num)); this.urls = this.cv.map(c => c.toDataURL()); } };
MJ.img = (k, cls = '') => `<img class="${cls}" src="${MJ.art.urls[k]}" alt="${MJ.kindName(k)}">`;
MJ.NAMES = ['あなた', '下家', '対面', '上家'];
})();
