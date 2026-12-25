// 3Dの卓。sync(game) で状態から並べ直す。席 r: 0手前(自分) 1右 2向かい 3左
(() => {
const MJ = globalThis.MJ, TW = 1, TH = 1.36, TD = .78, GAP = 1.03;
const C = { body: new THREE.Color(0xe9e0cb), back: new THREE.Color(0x94682f), bodyD: new THREE.Color(0x7d7869), backD: new THREE.Color(0x4a3417) };
MJ.Table = class {
  constructor(cv) {
    const T = THREE;
    this.cv = cv; this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(24, 1, 5, 500);
    this.sc.add(new T.HemisphereLight(0xf4f1e6, 0x4a4a42, 1.08));
    const L = new T.DirectionalLight(0xffe9c8, 1.15); L.position.set(-6, 21, 3); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.radius = 4;
    Object.assign(L.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 50 }); L.shadow.bias = -.0006; this.sc.add(L);
    const mat = (c, r = .6) => new T.MeshStandardMaterial({ color: c, roughness: r });
    const rr = (w, h, q) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y); return s; };
    const slab = (w, h, d, q, b) => { const g = new T.ExtrudeGeometry(rr(w - 2 * b, h - 2 * b, q), { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, b); return g; };
    const flat = (g, m, y, sh) => { const o = new T.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; o.castShadow = !!sh; this.sc.add(o); return o; };
    // 卓の真上の一灯。周辺が暗くなるのはこの光の広がりによる
    const lamp = new T.SpotLight(0xffdfb0, 2.25, 0, .66, 1, 0); lamp.position.set(-1, 28, 9); lamp.target.position.set(0, 0, 0); this.sc.add(lamp, lamp.target);
    // 織り目のあるマット、木のヘリ、床
    const nc = document.createElement('canvas'); nc.width = nc.height = 256; const nx = nc.getContext('2d'), id = nx.createImageData(256, 256); let q = 7;
    for (let i = 0; i < 65536; i++) { q = q * 16807 % 2147483647; const v = 214 + q % 34 + ((i % 256 + (i >> 8)) % 4 < 2 ? 4 : 0); id.data.set([v, v, v, 255], i * 4); } nx.putImageData(id, 0, 0);
    const nt = new T.CanvasTexture(nc); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.repeat.set(3.2, 3.2); nt.colorSpace = T.SRGBColorSpace; nt.anisotropy = 8;
    this.felt = flat(new T.PlaneGeometry(1, 1), new T.MeshLambertMaterial({ color: 0x3a5746, map: nt }), .01);
    const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 128; const wx = wc.getContext('2d'); wx.fillStyle = '#d9c9b8'; wx.fillRect(0, 0, 1024, 128); const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 190; i++) { const y = rnd() * 128, a = rnd() * 5, b = rnd() * 6.3; wx.strokeStyle = `rgba(${rnd() < .7 ? '40,18,8' : '255,232,205'},${.05 + rnd() * .16})`; wx.lineWidth = .5 + rnd() * 1.8; wx.beginPath(); for (let x = 0; x <= 1024; x += 32) wx.lineTo(x, y + Math.sin(x / 163 + b) * a); wx.stroke(); }
    // 薄暗い床: 無地。灯りの届く卓のまわりだけほのかに明るく、離れるほど暗くなる
    const fc = document.createElement('canvas'); fc.width = fc.height = 1024; const fx = fc.getContext('2d'); fx.fillStyle = 'rgb(52,40,30)'; fx.fillRect(0, 0, 1024, 1024);
    const gr = fx.createRadialGradient(512, 512, 90, 512, 512, 470); gr.addColorStop(0, 'rgba(9,7,6,0)'); gr.addColorStop(.35, 'rgba(9,7,6,.32)'); gr.addColorStop(.65, 'rgba(9,7,6,.8)'); gr.addColorStop(1, 'rgb(9,7,6)'); fx.fillStyle = gr; fx.fillRect(0, 0, 1024, 1024);
    const fd = fx.getImageData(0, 0, 1024, 1024); for (let i = 0; i < fd.data.length; i += 4) { const v = rnd() * 3 - 1.5; for (let j = 0; j < 3; j++) fd.data[i + j] += v; } fx.putImageData(fd, 0, 0); // 濃淡の縞が出ないよう、ごく細かい粒を混ぜる
    const ft = new T.CanvasTexture(fc); ft.colorSpace = T.SRGBColorSpace; ft.anisotropy = 8; flat(new T.PlaneGeometry(66, 66), new T.MeshLambertMaterial({ map: ft }), -1.9);
    this.sc.background = new T.Color(0x070504);
    const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(.07, .55); wt.colorSpace = T.SRGBColorSpace; wt.anisotropy = 8;
    this.wood = new T.MeshStandardMaterial({ color: 0x6e432b, map: wt, roughness: .38 }); this.frame = new T.Group(); this.sc.add(this.frame);
    this.pc = document.createElement('canvas'); this.pc.width = this.pc.height = 512; this.pt = new T.CanvasTexture(this.pc); this.pt.colorSpace = T.SRGBColorSpace; this.pt.anisotropy = 8;
    flat(slab(5.7, 5.7, .3, .2, .06), mat(0x191713, .5), 0, true);
    const pp = flat(new T.PlaneGeometry(5.2, 5.2), new T.MeshBasicMaterial({ map: this.pt }), .305); pp.receiveShadow = false;
    const front = slab(TW, TH, TD * .66, .1, .05); front.translate(0, 0, TD / 2 - TD * .66);
    const back = slab(TW, TH, TD * .38, .1, .05); back.translate(0, 0, -TD / 2);
    this.body = new T.InstancedMesh(front, mat(0xffffff, .35), 170); this.back = new T.InstancedMesh(back, mat(0xffffff, .5), 170);
    for (const m of [this.body, this.back]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.sc.add(m); }
    // 手前の手牌は別の場面として、卓の上から重ねて描く
    this.hs = new T.Scene(); this.hcam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 40); this.hcam.position.z = 20; this.hfaces = new T.Group(); this.hs.add(this.hfaces, new T.HemisphereLight(0xfff6e6, 0x6a6258, 2.1));
    const hl = new T.DirectionalLight(0xffedd2, 2.1); hl.position.set(-2, 3.5, 12); this.hs.add(hl);
    this.hbody = new T.InstancedMesh(front, mat(0xffffff, .35), 34); this.hback = new T.InstancedMesh(back, mat(0xffffff, .5), 34);
    for (const m of [this.hbody, this.hback]) { m.frustumCulled = false; m.count = 0; this.hs.add(m); } this.r.autoClear = false;
    this.fg = new T.PlaneGeometry(TW * .9, TH * .92); this.faces = new T.Group(); this.sc.add(this.faces); this.fm = [];
    this.stick = slab(3.4, .24, .16, .06, .03); this.sm = mat(0xffffff, .4); this.dot = new T.CircleGeometry(.07, 12); this.dm = new T.MeshBasicMaterial({ color: 0xa8321f });
    this.ring = new T.Mesh(new T.PlaneGeometry(1.13, 1.5), new T.MeshBasicMaterial({ color: 0xe8e2d2 })); this.sc.add(this.ring);
    this.skin(); this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(cv.parentElement); this.ro.observe(document.getElementById('stage')); this.fit();
    // 大きさが同じまま位置だけ変わったとき（開始画面から対局へ移るときなど）は上の監視では気づけない
    new MutationObserver(() => { const p = document.getElementById('stage'); if (this.at !== p.offsetTop + ',' + p.offsetLeft) this.fit(); }).observe(cv.parentElement, { attributes: true, attributeFilter: ['class'] });
  }
  skin() { // 牌の絵を貼り替える
    [...this.fm, ...(this.fd || [])].forEach(m => { m.map.dispose(); m.dispose(); });
    this.fm = MJ.art.cv.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .45 }); });
    this.fd = this.fm.map(m => { const d = m.clone(); d.color.set(0x6f6f6f); return d; });
  }
  // ヘリ: 四隅を45度で継いだ木枠。x,z0,z1 はマットの端
  rim(x, z0, z1) {
    const T = THREE, w = .95, key = [x, z0, z1].join(); if (this.rimKey === key) return; this.rimKey = key;
    this.frame.children.forEach(m => m.geometry.dispose()); this.frame.clear();
    const cz = (z0 + z1) / 2, hz = (z1 - z0) / 2; this.felt.scale.set(2 * x + .4, 2 * hz + .4, 1); this.felt.position.z = cz;
    for (const [half, dx, dz, ry] of [[x, 0, z0, 0], [x, 0, z1, Math.PI], [hz, -x, cz, Math.PI / 2], [hz, x, cz, -Math.PI / 2]]) {
      const b = .12, s = new T.Shape(); s.moveTo(-half - b, b); s.lineTo(half + b, b); s.lineTo(half + w - b, w - b); s.lineTo(-half - w + b, w - b); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: 2.1, bevelSize: b - .012, bevelThickness: b, bevelSegments: 4 }); g.rotateX(-Math.PI / 2);
      const m = new T.Mesh(g, this.wood); m.position.set(dx, -1.75, dz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.frame.add(m);
    }
  }
  fit() {
    const app = this.cv.parentElement, p = document.getElementById('stage'), W = app.clientWidth, H = app.clientHeight; if (!W || !H) return;
    const w = p.clientWidth, h = p.clientHeight, low = H < 500; if (!w || !h) return; this.at = p.offsetTop + ',' + p.offsetLeft;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(W, H, false); this.rim(9.75, -9.95, 10.25);
    // 斜め上から卓全体を収める
    const pts = [[-10.75, .4, -10.95], [10.75, .4, -10.95], [-10.75, .4, 11.2], [10.75, .4, 11.2], [10.75, -1.6, 11.2], [-10.75, -1.6, 11.2], [0, 1.4, -9]].map(a => new THREE.Vector3(...a)), dir = new THREE.Vector3(0, .77, .638).normalize();
    // 手牌は14枚1段。卓の手前のふちに重ね、幅は卓にそろえる（低い画面では押しやすいよう少しはみ出す）。stage の外（ヒントや役の欄）には出さない
    this.units = 14 * GAP + .6; this.u = Math.min(w / this.units, h * .2 / 1.5); let th = h - 1.1 * this.u, top = 0;
    for (let k = 0; k < 4; k++) {
      this.cam.clearViewOffset(); this.cam.aspect = w / th; let lo = 15, hi = 260, cz = 0;
      for (let i = 0; i < 22; i++) {
        const d = (lo + hi) / 2; let q, mid;
        for (let n = 0; n < 5; n++) {
          this.cam.position.copy(dir).multiplyScalar(d); this.cam.position.z += cz; this.cam.lookAt(0, 0, cz); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
          q = pts.map(v => v.clone().project(this.cam)); const ys = q.map(v => v.y); mid = (Math.max(...ys) + Math.min(...ys)) / 2; cz -= mid * d * .24;
        }
        (q.every(v => Math.abs(v.x) < .99 && Math.abs(v.y - mid) < .985) ? hi = d : lo = d);
      }
      const px = v => new THREE.Vector3(...v).project(this.cam), edge = px([10.75, .4, 11.2]).x * w;
      this.u = Math.min(low ? Math.min(edge * 1.3, w - (app.classList.contains('sheet') && !app.classList.contains('full') || w < W ? 8 : 132)) : Math.min(edge, w - 8), h * .2 / 1.5 * this.units) / this.units;
      top = (1 - px([0, .4, 9.95]).y) / 2 * th; if (k < 3) th = Math.min(h, h - (top + 1.5 * this.u + 5 - th)); // 手牌の下端が stage の下端に来るまで卓を詰める
    }
    const my = (1 - new THREE.Vector3(9, .6, 7.8).project(this.cam).y) / 2 * th; this.meldTop = Math.round(H - p.offsetTop - my); this.handTop = Math.round(H - p.offsetTop - Math.min(top, h - 1.5 * this.u - 3));
    top = Math.min(top, h - 1.5 * this.u - 3); this.handY = p.offsetTop + top + .75 * this.u;
    document.documentElement.style.setProperty('--ht', Math.round(H - p.offsetTop - top) + 'px'); // 画面の下端から手牌の上端まで
    const cx = p.offsetLeft + w / 2; Object.assign(this.hcam, { left: -cx / this.u, right: (W - cx) / this.u, top: H / 2 / this.u, bottom: -H / 2 / this.u }); this.hcam.updateProjectionMatrix();
    // 卓は stage の範囲に合わせ、床は画面全体に描く
    this.cam.setViewOffset(w, th, -p.offsetLeft, -p.offsetTop, W, H);
    if (this.last) this.sync(...this.last); else this.render(true); this.onfit?.();
  }
  plate(g) { // 全自動卓の中央盤: 局・風・点数・手番
    const x = this.pc.getContext('2d'), s = g.s, F = n => { x.font = `800 ${n}px "Kaisei Tokumin",serif`; }; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#191713'; x.fillRect(0, 0, 512, 512); x.textBaseline = 'middle';
    x.textAlign = 'center'; x.fillStyle = '#e8e2d2'; F(88); x.fillText(g.roundName(), 256, s.honba ? 236 : 258); if (s.honba) { F(42); x.fillText(s.honba + '本場', 256, 308); }
    for (let p = 0; p < 4; p++) {
      const on = s.phase === 'turn' && s.turn === p, w = '東南西北'[g.seatWind(p) - 27], n = String(s.scores[p]);
      x.save(); x.translate(256, 256); x.rotate(-p * Math.PI / 2); F(66); const nw = x.measureText(n).width; F(46); const ww = x.measureText(w).width + 16, l = -(nw + ww) / 2;
      x.textAlign = 'left'; x.fillStyle = p === g.dealer ? '#e0705a' : on ? '#fff' : '#b9b2a0'; x.fillText(w, l, 202); F(66); x.fillStyle = on ? '#fff' : '#b9b2a0'; x.fillText(n, l + ww, 200);
      if (on) { x.fillStyle = '#e8e2d2'; x.fillRect(-190, 241, 380, 9); } x.restore();
    }
    this.pt.needsUpdate = true;
  }
  sync(g, own = [], anim = false) {
    this.last = [g, own]; this.spots = [];
    const T = THREE, s = g.s, items = [], root = new T.Matrix4(), O = new T.Object3D(); this.plate(g); this.faces.clear(); this.ring.visible = false; const was = this.drop; this.drop = null;
    const end = s.phase === 'roundEnd' || s.phase === 'gameEnd', res = s.result;
    const put = (x, y, z, kind, mode, side) => {
      O.position.set(x, y, z); O.rotation.set(mode === 'up' ? -Math.PI / 2 : mode === 'down' ? Math.PI / 2 : 0, 0, side ? Math.PI / 2 : 0); O.updateMatrix();
      const m = new T.Matrix4().multiplyMatrices(root, O.matrix), it = { m, face: null }; items.push(it);
      if (kind != null) { const f = new T.Mesh(this.fg, this.fm[kind]); f.matrixAutoUpdate = false; f.receiveShadow = true; f.matrix.copy(m).multiply(new T.Matrix4().makeTranslation(0, 0, TD / 2 + .008)); this.faces.add(f); it.face = f; }
      return it;
    };
    s.players.forEach((pl, r) => {
      root.makeRotationY(r * Math.PI / 2);
      let x = 0, n = 0, turnIt = false;
      pl.river.forEach((d, i) => {
        // 鳴かれた牌は河から除いて詰める。それがリーチ宣言牌なら、次の捨て牌を横向きにする
        if (d.riichi) turnIt = true;
        if (d.taken) return;
        const side = turnIt; turnIt = false;
        if (n % 6 === 0 && n <= 12) x = -2.6 * GAP;
        const row = Math.min(2, n / 6 | 0); n++;
        if (side) x += (TH - TW) / 2;
        const z = 3.75 + row * (TH + .06), it = put(x, TD / 2, z, d.id >> 2, 'up', side);
        if (s.last && !s.last.chankan && s.last.p === r && s.last.id === d.id && s.phase !== 'turn' || (i === pl.river.length - 1 && s.phase === 'turn' && s.drawn != null && (r + 1) % 4 === s.turn)) {
          this.ring.visible = true; this.ring.matrixAutoUpdate = false; O.position.set(x, .02, z); O.rotation.set(-Math.PI / 2, 0, side ? Math.PI / 2 : 0); O.updateMatrix(); this.ring.matrix.multiplyMatrices(root, O.matrix);
          // 動きは1枚につき1回だけ。途中で描き直しが入ったときは続きから動かす
          const fresh = anim && !(this.moved?.id === d.id && this.moved.wall === s.wall), going = was?.id === d.id && performance.now() - was.t < 190;
          if (anim) this.moved = { id: d.id, wall: s.wall };
          if (fresh || going) this.drop = { id: d.id, it, i: items.length - 1, m: it.m.clone(), t: fresh ? performance.now() : was.t, v: new T.Vector3(0, 0, 5).applyMatrix4(root) };
        }
        x += GAP + (side ? (TH - TW) / 2 : 0);
      });
      if (pl.riichi) { O.position.set(0, .02, 3.02 - .02); O.rotation.set(-Math.PI / 2, 0, 0); O.updateMatrix(); const k = new T.Mesh(this.stick, this.sm); k.matrixAutoUpdate = false; k.matrix.multiplyMatrices(root, O.matrix); this.faces.add(k); O.position.y = .2; O.updateMatrix(); const e = new T.Mesh(this.dot, this.dm); e.matrixAutoUpdate = false; e.matrix.multiplyMatrices(root, O.matrix); this.faces.add(e); }
      if (r === 0) this.own(own, pl);
      const show = end && res && (res.type === 'win' ? res.winner === r : res.tenpai.includes(r)), hand = show ? pl.hand.slice().sort((a, b) => a - b) : pl.hand;
      if (r) hand.forEach((t, i) => { const gap = !show && s.phase === 'turn' && s.turn === r && s.drawn != null && i === hand.length - 1 ? .35 : 0; put(-6.9 + i * GAP + gap, show ? TD / 2 : TH / 2, 8.5, show ? t >> 2 : null, show ? 'up' : 'stand'); });
      let mx = 9.3; // 鳴いた牌は、自分も相手も卓の上の右手前に寝かせて置く
      pl.melds.forEach(m => {
        for (const c of MJ.meldLayout(m).reverse()) { const w = c.side ? TH : TW; mx -= w / 2; put(mx, TD / 2, 8.5 + (c.side ? (TH - TW) / 2 : 0), c.back ? null : c.id >> 2, c.back ? 'down' : 'up', c.side); mx -= w / 2 + .03; }
        mx -= .2;
      });
    });
    items.forEach((it, i) => { this.body.setMatrixAt(i, it.m); this.back.setMatrixAt(i, it.m); this.body.setColorAt(i, it.dim ? C.bodyD : C.body); this.back.setColorAt(i, it.dim ? C.backD : C.back); });
    for (const b of [this.body, this.back]) { b.count = items.length; b.instanceMatrix.needsUpdate = true; if (b.instanceColor) b.instanceColor.needsUpdate = true; }
    if (this.drop && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.tick(); else this.render(true);
  }
  // 自分の手牌: 卓とは別に、画面の一番手前に1段で立てて並べる
  own(list, pl) {
    const T = THREE, n = this.units, all = [], O = new T.Object3D();
    const put = (x, k, o = {}) => {
      const y = (this.cv.clientHeight / 2 - this.handY) / this.u;
      O.position.set(x, y + (o.sel ? .2 : 0), 0); O.rotation.set(.2, 0, 0); O.updateMatrix();
      const m = O.matrix.clone(); all.push({ m, dim: o.dim });
      if (k != null) { const f = new T.Mesh(this.fg, (o.dim ? this.fd : this.fm)[k]); f.matrixAutoUpdate = false; f.matrix.copy(m).multiply(new T.Matrix4().makeTranslation(0, 0, TD / 2 + .008)); this.hfaces.add(f); }
      return m;
    };
    this.hfaces.clear(); document.documentElement.style.setProperty('--at', (pl.melds.length ? this.meldTop : this.handTop) + 'px'); // ボタンは、鳴いた牌があればその上に出す
    list.forEach((t, i) => this.spots.push({ id: t.id, m: put(-n / 2 + .15 + (i + .5) * GAP + (t.drawn ? .3 : 0), t.id >> 2, t) }));
    all.forEach((a, i) => { this.hbody.setMatrixAt(i, a.m); this.hback.setMatrixAt(i, a.m); this.hbody.setColorAt(i, a.dim ? C.bodyD : C.body); this.hback.setColorAt(i, a.dim ? C.backD : C.back); });
    for (const b of [this.hbody, this.hback]) { b.count = all.length; b.instanceMatrix.needsUpdate = true; if (b.instanceColor) b.instanceColor.needsUpdate = true; }
  }
  // 手牌1枚ごとの画面上の位置（押せる領域に使う）
  rects() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight; this.hcam.updateMatrixWorld();
    return this.spots.map(({ id, m }) => {
      const q = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(a * TW / 2, b * TH / 2, TD / 2).applyMatrix4(m).project(this.hcam)), X = q.map(v => (v.x + 1) / 2 * w), Y = q.map(v => (1 - v.y) / 2 * h);
      return { id, x: Math.min(...X), y: Math.min(...Y), w: Math.max(...X) - Math.min(...X), h: Math.max(...Y) - Math.min(...Y) };
    });
  }
  tick() {
    const d = this.drop; if (!d) return;
    const f = Math.min(1, (performance.now() - d.t) / 190), e = (1 - f) ** 2, m = new THREE.Matrix4().makeTranslation(d.v.x * e, 2.2 * e, d.v.z * e).multiply(d.m);
    this.body.setMatrixAt(d.i, m); this.back.setMatrixAt(d.i, m); this.body.instanceMatrix.needsUpdate = this.back.instanceMatrix.needsUpdate = true;
    d.it.face.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, 0, TD / 2 + .008)); this.render(true);
    if (f < 1) requestAnimationFrame(() => this.drop === d && this.tick());
  }
  render(sh) { if (sh) this.r.shadowMap.needsUpdate = true; this.r.clear(); this.r.render(this.sc, this.cam); this.r.clearDepth(); this.r.render(this.hs, this.hcam); }
};
// 鳴いた牌の並び（誰から鳴いたかで横向きの位置が変わる）
MJ.meldLayout = m => {
  if (m.type === 'ankan') return m.tiles.map((id, i) => ({ id, back: i === 0 || i === 3 }));
  const rest = m.tiles.filter(t => t !== m.called).map(id => ({ id })), at = m.from === 3 ? 0 : m.from === 2 ? 1 : rest.length;
  rest.splice(at, 0, { id: m.called, side: true }); return rest;
};
})();
