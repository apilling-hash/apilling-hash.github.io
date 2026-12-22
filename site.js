// Motion for the portfolio. Plain script, no build step, no libraries.
// The page is complete without it: this file adds the particle swarm, the squashing headings and the count-ups.
(() => {
  'use strict';
  const html = document.documentElement;
  if (!html.classList.contains('js-motion')) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const small = () => innerWidth < 760;

  // ---------- Fit type: hold a line at a fixed width while its width axis changes ----------
  // load 0 = condensed and tall, load 1 = extended and short. Same line width either way.
  const WD = [62, 71, 80, 89, 98, 107, 116, 125];
  function makeFit(el, wght, maxFs, spacing) {
    const lines = [...el.querySelectorAll('[data-line]')].map(s => s.textContent.trim());
    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:100px;line-height:1;text-transform:uppercase;font-weight:' + wght + ';letter-spacing:' + spacing;
    probe.style.fontFamily = getComputedStyle(el).fontFamily;
    document.body.appendChild(probe);
    let table = null, last = '';
    function measure() {
      const one = lines.length < 2 || getComputedStyle(el).getPropertyValue('--oneline').trim() !== '0';
      const texts = one ? [lines.join(' ')] : lines;
      table = WD.map(w => {
        probe.style.fontVariationSettings = `"wght" ${wght}, "wdth" ${w}`;
        let m = 0;
        for (const t of texts) { probe.textContent = t; m = Math.max(m, probe.getBoundingClientRect().width); }
        return m / 100;
      });
      last = '';
    }
    function emAt(w) {
      const x = (w - 62) / 63 * (WD.length - 1), i = Math.min(WD.length - 2, Math.floor(x));
      return table[i] + (table[i + 1] - table[i]) * (x - i);
    }
    function apply(load, boxW) {
      if (!table || !boxW) return 0;
      const w = 62 + 63 * clamp(load);
      const fs = Math.min(maxFs(), boxW / emAt(w));
      const key = fs.toFixed(1) + '|' + w.toFixed(1);
      if (key !== last) {
        last = key;
        el.style.fontSize = fs.toFixed(1) + 'px';
        el.style.fontVariationSettings = `"wght" ${wght}, "wdth" ${w.toFixed(1)}`;
      }
      return fs;
    }
    return { measure, apply };
  }

  // The name: two lines, both exactly as wide as the page. AXEL goes to the widest cut; PILLING takes whatever height is left.
  const nameEl = document.querySelector('.name'), nameSpans = [...nameEl.querySelectorAll('[data-line]')], heroEl = nameEl.parentElement;
  const nameEm = nameSpans.map(sp => {
    const probe = document.createElement('span'); let table = null;
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:100px;line-height:1;text-transform:uppercase;font-weight:800';
    probe.style.fontFamily = getComputedStyle(nameEl).fontFamily; probe.textContent = sp.textContent.trim();
    document.body.appendChild(probe);
    return {
      measure() { table = WD.map(w => { probe.style.fontVariationSettings = `"wght" 800, "wdth" ${w}`; return probe.getBoundingClientRect().width / 100; }); },
      em(w) { const x = (w - 62) / 63 * (WD.length - 1), i = Math.min(WD.length - 2, Math.floor(x)); return table[i] + (table[i + 1] - table[i]) * (x - i); },
      wdthFor(em) { let a = 62, b = 125; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.em(m) < em) a = m; else b = m; } return (a + b) / 2; }
    };
  });
  const LH = 0.74, KW = [[62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded']];
  const keyword = w => KW.reduce((p, q) => Math.abs(q[0] - w) < Math.abs(p[0] - w) ? q : p)[1];
  const ink = document.createElement('canvas').getContext('2d');
  function bearings(i, w) { // blank space left and right of the letters, in em
    const t = nameSpans[i].textContent.trim().toUpperCase();
    ink.font = `800 ${keyword(w)} 200px Archivo, "Arial Narrow", Arial, sans-serif`;
    const m = ink.measureText(t);
    return m.actualBoundingBoxRight === undefined ? [0, 0] : [-m.actualBoundingBoxLeft / 200, (m.width - m.actualBoundingBoxRight) / 200];
  }
  function sizeName() {
    nameEm.forEach(n => n.measure());
    const cs = getComputedStyle(heroEl), intro = heroEl.querySelector('.hero-intro').offsetHeight;
    let W = heroEl.clientWidth - 2 * parseFloat(cs.paddingLeft);
    const H = innerHeight * 0.94 - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - intro - parseFloat(cs.rowGap || cs.gap || 24);
    const least = LH * (1 / nameEm[0].em(125) + 1 / nameEm[1].em(125)) + 0.012;
    if (W * least > H) W = Math.max(240, H / least);
    const f1 = W / nameEm[0].em(125), room = Math.min(H - LH * f1 - W * 0.012, LH * f1 * 1.45);
    const w2 = nameEm[1].wdthFor(W / Math.max(room / LH, W / nameEm[1].em(125))), f2 = W / nameEm[1].em(w2);
    [[f1, 125], [f2, w2]].forEach(([f, w], i) => {
      const [l, r] = bearings(i, w); f = W / (nameEm[i].em(w) - l - r); nameSpans[i].style.marginLeft = (-l * f).toFixed(1) + 'px';
      nameSpans[i].style.fontSize = f.toFixed(1) + 'px'; nameSpans[i].style.fontVariationSettings = `"wght" 800, "wdth" ${w.toFixed(1)}`; nameSpans[i]._w = w;
    });
    nameSpans[1].style.marginTop = (W * 0.012).toFixed(1) + 'px';
  }

  // ---------- Count-ups ----------
  const countIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    const el = e.target, to = +el.dataset.count, t0 = performance.now();
    (function tick(now) {
      const t = clamp((now - t0) / 1100);
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(tick);
    })(t0);
  }), { threshold: 0.6 });
  function armCounts() {
    document.querySelectorAll('[data-count]').forEach(el => {
      el.style.display = 'inline-block';
      el.style.minWidth = el.getBoundingClientRect().width.toFixed(1) + 'px';
      el.textContent = '0';
      countIO.observe(el);
    });
  }

  // ---------- Station headings: squash as they reach reading height ----------
  const heads = [...document.querySelectorAll('.station h2[data-fit]')].map(el => ({
    fit: makeFit(el, 800, () => (small() ? 112 : 168), '-.01em'), box: el.closest('.st-head'), w: 0
  }));
  function sizeHeads() {
    heads.forEach(h => {
      h.fit.measure();
      h.w = h.box.clientWidth;
      const fs = h.fit.apply(0, h.w);
      if (fs) h.box.style.setProperty('--h', Math.ceil(fs * 0.8) + 'px');
    });
  }
  function headsStep() {
    const vh = innerHeight;
    heads.forEach(h => {
      const r = h.box.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) return;
      h.fit.apply(smooth(vh * 0.98, vh * (small() ? 0.66 : 0.5), r.bottom), h.w);
    });
  }

  // ---------- Product screenshot tips up into place ----------
  const shot = document.querySelector('.shot img');
  function shotStep() {
    if (!shot) return;
    const r = shot.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const t = smooth(innerHeight, innerHeight * 0.45, r.top);
    shot.style.transform = `rotateX(${((1 - t) * 30).toFixed(2)}deg) scale(${(0.88 + 0.12 * t).toFixed(4)})`;
  }

  // ---------- The swarm: one set of particles, seven shapes, drawn on a fixed canvas over the page ----------
  // Each shape has a slot (the element whose box it fills) and an anchor (the element whose scroll position turns it on).
  function initSwarm() {
    const canvas = document.getElementById('gl');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    const N = small() ? 9000 : 20000, HW = 3;

    // deterministic random so the shapes are the same on every visit
    let seed = 7;
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const sph = () => { const u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; };
    const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const shuffle = s => {
      for (let i = N - 1; i > 0; i--) {
        const j = (rnd() * (i + 1)) | 0;
        for (let c = 0; c < 4; c++) { const t = s[i * 4 + c]; s[i * 4 + c] = s[j * 4 + c]; s[j * 4 + c] = t; }
      }
      return s;
    };

    // balls and sticks -> points. items: {p,r,acc} spheres, {a,b,r,acc} sticks
    function fill(items, scale, M = N) {
      const out = new Float32Array(N * 4);
      const w = items.map(it => it.p ? it.r * it.r * 12.57 : Math.hypot(...sub(it.b, it.a)) * 6.28 * it.r * 1.6);
      const total = w.reduce((s, v) => s + v, 0);
      let i = 0;
      items.forEach((it, k) => {
        const n = k === items.length - 1 ? M - i : Math.min(M - i, Math.round(M * w[k] / total));
        for (let j = 0; j < n; j++, i++) {
          let p;
          if (it.p) p = add(it.p, sph(), it.r * (0.55 + 0.45 * Math.sqrt(rnd())));
          else p = add(mixv(it.a, it.b, rnd()), sph(), it.r * rnd());
          out[i * 4] = p[0] * scale; out[i * 4 + 1] = p[1] * scale; out[i * 4 + 2] = p[2] * scale; out[i * 4 + 3] = it.acc || 0;
        }
      });
      return out;
    }

    // --- shapes read from the page, so the particles land exactly where the HTML would be ---
    function fromBox(r, pick) { // pick() returns [x, y, accent] in px inside the box
      const out = new Float32Array(N * 4), hh = HW * r.height / r.width;
      for (let i = 0; i < N; i++) {
        const p = pick(i);
        out[i * 4] = (p[0] / r.width - 0.5) * 2 * HW; out[i * 4 + 1] = -(p[1] / r.height - 0.5) * 2 * hh;
        out[i * 4 + 2] = (rnd() - 0.5) * 0.12; out[i * 4 + 3] = p[2];
      }
      return out;
    }
    function fromName() {
      const r = nameEl.getBoundingClientRect();
      if (r.width < 4) return null;
      const w = Math.ceil(r.width), h = Math.ceil(r.height), c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
      nameSpans.forEach(sp => {
        const b = sp.getBoundingClientRect(), fs = parseFloat(getComputedStyle(sp).fontSize);
        x.font = `800 ${keyword(sp._w)} ${fs}px Archivo, "Arial Narrow", Arial, sans-serif`;
        const t = sp.textContent.trim().toUpperCase(), m = x.measureText(t), asc = m.fontBoundingBoxAscent || fs * 0.88, desc = m.fontBoundingBoxDescent || fs * 0.21;
        x.save(); x.translate(b.left - r.left, b.top - r.top + b.height / 2 + (asc - desc) / 2); x.scale(b.width / m.width, 1); x.fillText(t, 0, 0); x.restore();
      });
      const d = x.getImageData(0, 0, w, h).data, px = [];
      for (let i = 3, k = 0; i < d.length; i += 4, k++) if (d[i] > 110) px.push(k);
      if (px.length < 50) return null;
      return fromBox(r, () => { const k = px[(rnd() * px.length) | 0]; return [(k % w) + rnd(), ((k / w) | 0) + rnd(), rnd() < 0.05 ? 1 : 0]; });
    }

    const CHECK = window.CHECK;
    function fromDots() {
      const c = CHECK.points(), r = CHECK.el.getBoundingClientRect();
      if (r.width < 4) return null;
      return fromBox(r, i => { const p = c.p[i % c.p.length], a = rnd() * 6.2832, q = c.r * Math.sqrt(rnd()); return [p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, p[2]]; });
    }

    // --- shapes built from geometry ---
    function molecule() { // a cyclic siloxane ring (D4): Si-O ring, two methyls on each silicon
      const items = [], si = [], ox = [];
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * 6.2832, b = a + 6.2832 / 8;
        si.push([Math.cos(a) * 1.28, 0.17 * (k % 2 ? 1 : -1), Math.sin(a) * 1.28]);
        ox.push([Math.cos(b) * 1.12, 0, Math.sin(b) * 1.12]);
      }
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * 6.2832, out = [Math.cos(a), 0, Math.sin(a)];
        items.push({ p: si[k], r: 0.33 }, { p: ox[k], r: 0.25, acc: 1 });
        items.push({ a: si[k], b: ox[k], r: 0.05 }, { a: ox[k], b: si[(k + 1) % 4], r: 0.05 });
        for (const s of [1, -1]) {
          const c = add(add(si[k], out, 0.6), [0, s, 0], 0.88);
          items.push({ p: c, r: 0.22 }, { a: si[k], b: c, r: 0.045 });
          const u = norm(sub(c, si[k])), v = norm(cross(u, [0.3, 0.1, 1])), w2 = cross(u, v);
          for (let h = 0; h < 3; h++) {
            const th = h * 2.0944 + k;
            const hp = add(add(add(c, u, 0.2), v, Math.cos(th) * 0.36), w2, Math.sin(th) * 0.36);
            items.push({ p: hp, r: 0.12 }, { a: c, b: hp, r: 0.03 });
          }
        }
      }
      return shuffle(fill(items, 1.12));
    }
    function loops() { // 11 blocks of 17 x 17 dots: about 3,200 control loops, 1,000 of them amber
      const out = new Float32Array(N * 4), per = 17, S = 11 * per * per, pitch = 0.062, bw = per * pitch, gap = 0.2;
      const blocks = [];
      [4, 4, 3].forEach((c, r) => { for (let k = 0; k < c; k++) blocks.push([(k - (c - 1) / 2) * (bw + gap), (1 - r) * (bw + gap)]); });
      const bad = new Uint8Array(S); let nb = 0;
      while (nb < 1000) { const s = (rnd() * S) | 0; if (!bad[s]) { bad[s] = 1; nb++; } }
      for (let i = 0; i < N; i++) {
        const s = i % S, layer = (i / S) | 0, b = (s / (per * per)) | 0, c = s % (per * per);
        const x = blocks[b][0] + ((c % per) - (per - 1) / 2) * pitch, y = blocks[b][1] + (((c / per) | 0) - (per - 1) / 2) * pitch;
        out[i * 4] = x; out[i * 4 + 1] = y; out[i * 4 + 2] = -0.06 * x * x + 0.35 + layer * 0.01; out[i * 4 + 3] = bad[s];
      }
      return out;
    }
    function agents() { // planner -> builders -> reviewers -> test gate -> three shops
      const items = [], P = [-2.35, 0, 0], gate = [1.2, 0, 0];
      items.push({ p: P, r: 0.3, acc: 1 });
      for (let k = 0; k < 5; k++) {
        const y = (k - 2) * 0.64, b = [-1.1, y, k % 2 ? 0.3 : -0.3], rv = [0.1, y * 0.78, k % 2 ? -0.22 : 0.22];
        items.push({ p: b, r: 0.17 }, { p: rv, r: 0.12 }, { a: P, b, r: 0.022 }, { a: b, b: rv, r: 0.022 }, { a: rv, b: gate, r: 0.022 });
      }
      for (let k = 0; k < 3; k++) { const s = [2.45, (1 - k) * 0.82, 0]; items.push({ p: s, r: 0.2, acc: 1 }, { a: gate, b: s, r: 0.022 }); }
      const ring = Math.round(N * 0.2), out = fill(items, 1, N - ring);
      for (let j = 0; j < ring; j++) { // the gate: a ring with a lattice of small dots inside it
        const i = N - 1 - j; let y, z;
        if (j % 3 === 0) { const a = rnd() * 6.2832; y = Math.cos(a) * 0.86; z = Math.sin(a) * 0.86; }
        else { do { y = (Math.round((rnd() * 2 - 1) * 11) / 11) * 0.8; z = (Math.round((rnd() * 2 - 1) * 11) / 11) * 0.8; } while (y * y + z * z > 0.62); }
        out[i * 4] = 1.2 + (rnd() - 0.5) * 0.03; out[i * 4 + 1] = y; out[i * 4 + 2] = z; out[i * 4 + 3] = j % 3 === 0 ? 1 : 0;
      }
      return shuffle(out);
    }
    function spring() { // a coil spring with closed ends
      const out = new Float32Array(N * 4), turns = 6.5, R = 1.4, H = 4.5, e = 0.07;
      for (let i = 0; i < N; i++) {
        const t = rnd(), a = t * turns * 6.2832, y = (clamp((t - e) / (1 - 2 * e)) - 0.5) * H, o = sph(), wr = 0.15 * Math.sqrt(rnd());
        out[i * 4] = Math.cos(a) * R + o[0] * wr; out[i * 4 + 1] = y + o[1] * wr; out[i * 4 + 2] = Math.sin(a) * R + o[2] * wr; out[i * 4 + 3] = rnd() < 0.05 ? 1 : 0;
      }
      return out;
    }
    function bars() { // credits per term as stacked plates: 19, 22, 22, with a dotted line at the standard 15
      const out = new Float32Array(N * 4), terms = [19, 22, 22], pitch = 0.2, y0 = -2.2, line = Math.round(N * 0.035), plates = 63;
      let i = 0;
      for (; i < line; i++) { const k = Math.floor(rnd() * 34); out[i * 4] = -2.45 + k * 0.148 + rnd() * 0.05; out[i * 4 + 1] = y0 + 15 * pitch - 0.025 + (rnd() - 0.5) * 0.02; out[i * 4 + 2] = 0.34; out[i * 4 + 3] = 0; }
      for (; i < N; i++) {
        let c = (i - line) % plates, t = 0; while (c >= terms[t]) { c -= terms[t]; t++; }
        out[i * 4] = (t - 1) * 1.6 + (rnd() - 0.5) * 1.15; out[i * 4 + 1] = y0 + c * pitch + rnd() * 0.15; out[i * 4 + 2] = (rnd() - 0.5) * 0.6; out[i * 4 + 3] = c >= 15 ? 1 : 0;
      }
      return shuffle(out);
    }
    function cloud() { const out = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const p = sph(), r = 2 * Math.cbrt(rnd()); out[i * 4] = p[0] * r; out[i * 4 + 1] = p[1] * r; out[i * 4 + 2] = p[2] * r; } return out; }

    const me = document.getElementById('me');
    const sculpt = document.getElementById('sculpt'), bodies = [...document.querySelectorAll('.station-body')];
    const stLine = () => (small() ? 0.69 : 0.5);
    // size: dot size. yaw: sway in radians. par: how much the pointer turns it.
    const S = [
      { slot: nameEl, anchor: nameEl, line: () => 0.5, dom: fromName, size: 0.9, yaw: 0.05, pitch: 0, par: 0.08, fuzz: 0.02 },
      ...(CHECK ? [{ slot: CHECK.el, anchor: document.getElementById('check'), line: () => 0.52, dom: fromDots, size: 0.8, yaw: 0, pitch: 0, par: 0, check: 1 }] : []),
      { slot: sculpt, anchor: bodies[0], line: stLine, hw: 2.75, hh: 2.75, size: 1.45, yaw: 1.15, pitch: 0.62, par: 0.7, data: molecule() },
      { slot: sculpt, anchor: bodies[1], line: stLine, hw: 2.65, hh: 1.95, size: 0.8, yaw: 0.3, pitch: -0.04, par: 0.7, data: loops(), scan: 1 },
      { slot: sculpt, anchor: bodies[2], line: stLine, hw: 2.9, hh: 1.75, size: 1.05, yaw: 0.36, pitch: 0.12, par: 0.7, data: agents(), pulse: 1 },
      { slot: sculpt, anchor: bodies[3], line: stLine, hw: 2.0, hh: 2.6, size: 1.0, yaw: 1.2, pitch: 0.16, par: 0.7, data: spring(), breath: 1 },
      { slot: sculpt, anchor: bodies[4], line: stLine, hw: 2.6, hh: 2.5, size: 0.9, yaw: 0.5, pitch: 0.14, par: 0.6, data: bars() },
      { slot: sculpt, anchor: bodies[5], line: stLine, hw: 2.05, hh: 2.5625, size: 0.85, yaw: 0.05, pitch: 0, par: 0.08, fuzz: 0.03, data: cloud() }
    ];
    const upload = s => { if (!s.buf) s.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.bufferData(gl.ARRAY_BUFFER, s.data, gl.STATIC_DRAW); };

    // the last shape is a photo redrawn in points: brighter pixels get more of them
    (function portrait(s) {
      const img = new Image();
      img.onload = () => {
        try {
          const W = 160, H = 200, c = document.createElement('canvas'); c.width = W; c.height = H;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(img, 0, 0, W, H);
          const d = x.getImageData(0, 0, W, H).data, cum = new Float32Array(W * H);
          let tot = 0;
          for (let k = 0; k < W * H; k++) { const l = (0.3 * d[k * 4] + 0.59 * d[k * 4 + 1] + 0.11 * d[k * 4 + 2]) / 255; tot += Math.pow(Math.max(0, l - 0.06), 1.2) + 0.004; cum[k] = tot; }
          const out = new Float32Array(N * 4);
          for (let i = 0; i < N; i++) {
            const v = rnd() * tot; let lo = 0, hi = W * H - 1;
            while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < v) lo = m + 1; else hi = m; }
            const X = (lo % W) + rnd(), Y = ((lo / W) | 0) + rnd(), r = d[lo * 4], b = d[lo * 4 + 2], l = (0.3 * r + 0.59 * d[lo * 4 + 1] + 0.11 * b) / 255;
            out[i * 4] = (X / W - 0.5) * 2 * s.hw; out[i * 4 + 1] = -(Y / H - 0.5) * 2 * s.hh; out[i * 4 + 2] = (l - 0.5) * 0.25;
            out[i * 4 + 3] = (r - b) / 255 > 0.36 && l > 0.62 ? 1 : 0;
          }
          s.data = out; upload(s);
        } catch (err) { console.warn('portrait off', err); }
      };
      img.src = 'assets/axel-portrait-crop.jpg';
    })(S[S.length - 1]);

    const VS = `
attribute vec4 aA; attribute vec4 aB; attribute float aSeed;
uniform float uF, uTime, uPx, uYaw, uPitch, uIntro, uAspect, uFade, uLens, uScanT;
uniform vec2 uSize, uBreath, uPulse, uFuzz, uScan, uCenter, uUnit; uniform vec3 uMouse;
varying vec3 vCol; varying float vA;
void main(){
  float d = aSeed * .4;
  float t = smoothstep(d, d + .6, uF);
  vec3 p = mix(aA.xyz, aB.xyz, t);
  float acc = mix(aA.w, aB.w, t);
  // audit sweep: a line crosses the grid, misconfigured loops light up behind it and step forward out of the panel
  float w1 = mix(uScan.x, uScan.y, t);
  float cyc = mod(uScanT, 10.);
  float front = mix(-2.9, 2.9, clamp((cyc - .6) / 4.2, 0., 1.));
  float found = smoothstep(front + .02, front - .1, p.x) * (1. - smoothstep(9.2, 9.8, cyc)) * step(.6, cyc);
  float line = w1 * smoothstep(.09, 0., abs(p.x - front)) * step(.6, cyc) * step(cyc, 4.8);
  p.z += w1 * acc * found * .55;
  acc = mix(acc, acc * found, w1);
  float k = sin(3.14159 * t);
  float s1 = aSeed * 91.7; float s2 = aSeed * 57.3;
  p += vec3(sin(s1 + uTime * 1.3), cos(s2 + uTime * 1.1), sin(s1 * .37 - uTime * .9)) * k * 1.25;
  float sw = k * 2.4 * (fract(aSeed * 7.13) - .5);
  p.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * p.xz;
  p += (.012 + mix(uFuzz.x, uFuzz.y, t) * fract(aSeed * 13.7)) * vec3(sin(uTime * 2. + s1), cos(uTime * 1.7 + s2), sin(uTime * 1.3 + s1 * .5));
  p.y *= 1. - mix(uBreath.x, uBreath.y, t) * .11 * (.5 + .5 * sin(uTime * 2.4));
  float pulse = mix(uPulse.x, uPulse.y, t) * smoothstep(.72, 1., sin(p.x * 2.6 - uTime * 3.2));
  float ti = smoothstep(aSeed * .55, aSeed * .55 + .45, uIntro);
  p = mix(vec3(sin(s1 * 1.3), cos(s2 * 2.1), sin(s1 * .7 + s2)) * 6., p, ti);
  float cy = cos(uYaw); float sy = sin(uYaw); float cp = cos(uPitch); float sp = sin(uPitch);
  vec3 q = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  float persp = 12. / (12. - q.z);
  vec2 ndc = uCenter + q.xy * persp * uUnit;
  vec2 dm = (ndc - uMouse.xy) * vec2(uAspect, 1.);
  float push = uMouse.z * smoothstep(mix(.3, .46, uLens), 0., length(dm));
  ndc += normalize(dm + vec2(1e-4)) / vec2(uAspect, 1.) * push * .11;
  gl_Position = vec4(ndc, 0., 1.);
  float fly = k + (1. - ti);
  gl_PointSize = uPx * mix(uSize.x, uSize.y, t) * (1. + .7 * acc + 1.4 * fly + 1.3 * pulse + 1.5 * push + 1.1 * line) * persp;
  vec3 col = mix(vec3(.86, .9, 1.), vec3(1., .66, .2), acc);
  vCol = mix(col, vec3(1., .82, .55), clamp(fly * .8 + pulse + push + line * .7, 0., 1.));
  float near = clamp((q.z + 2.8) / 5.6, 0., 1.);
  float hole = uLens * smoothstep(.5, .34, length(dm));
  vA = max(uFade, hole) * mix(.42, 1., near) * (.6 + .4 * acc + .5 * pulse + .3 * fly + .5 * line);
}`;
    const FS = `
precision mediump float; varying vec3 vCol; varying float vA;
void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .12, d) * vA; gl_FragColor = vec4(vCol * a, a); }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);
    const locA = gl.getAttribLocation(prog, 'aA'), locB = gl.getAttribLocation(prog, 'aB'), locS = gl.getAttribLocation(prog, 'aSeed');
    const seeds = new Float32Array(N); for (let i = 0; i < N; i++) seeds[i] = rnd();
    const seedBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locS); gl.vertexAttribPointer(locS, 1, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(locA); gl.enableVertexAttribArray(locB);
    const U = {}; ['uF', 'uTime', 'uPx', 'uYaw', 'uPitch', 'uIntro', 'uAspect', 'uFade', 'uLens', 'uScan', 'uScanT', 'uSize', 'uBreath', 'uPulse', 'uFuzz', 'uCenter', 'uUnit', 'uMouse'].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    S.forEach(s => { if (s.data) upload(s); });

    let vw = 1, vh = 1, dpr = 1;
    function resize() {
      dpr = Math.min(2, devicePixelRatio || 1);
      vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(U.uAspect, vw / vh);
      gl.uniform1f(U.uPx, (small() ? 1.75 : 2.3) * dpr);
      S.forEach(s => { if (s.dom) { const d = s.dom(); if (d) { s.data = d; upload(s); } else if (!s.data) { s.data = cloud(); upload(s); } } });
    }
    function metrics(s) {
      const r = s.slot.getBoundingClientRect();
      const unit = s.dom ? r.width / (2 * HW) : Math.min(r.width / (2 * s.hw), r.height / (2 * s.hh)) * 0.94;
      return [r.left + r.width / 2, r.top + r.height / 2, unit];
    }

    const setO = (el, v) => { const s = v.toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
    let scanT = 0, lensOn = false, lastDots = -1, dotsVersion = CHECK ? CHECK.version : '';
    function refreshDots() { dotsVersion = CHECK.version; const q = S.find(k => k.check), d = q.dom(); if (d) { q.data = d; upload(q); } }
    let phase = 0, mx = 0, my = 0, tx = 0, ty = 0, mxp = 0, myp = 0, lastMove = -1e9, intro = 0;
    addEventListener('pointermove', e => {
      mxp = e.clientX / vw * 2 - 1; myp = 1 - e.clientY / vh * 2; lastMove = performance.now();
      if (e.pointerType === 'mouse') { tx = e.clientX / vw - 0.5; ty = e.clientY / vh - 0.5; }
    }, { passive: true });

    function step(dt, time) {
      const d = S.map(s => { const r = s.anchor.getBoundingClientRect(); return r.top + r.height / 2 - s.line() * vh; });
      let target = 0;
      if (d[S.length - 1] <= 0) target = S.length - 1;
      else for (let i = S.length - 2; i >= 0; i--) if (d[i] <= 0) { target = i + smooth(0.3, 0.7, -d[i] / (d[i + 1] - d[i])); break; }
      phase += (target - phase) * (1 - Math.exp(-dt * 5));
      intro = Math.min(1, intro + dt / 2.1);
      mx += (tx - mx) * (1 - Math.exp(-dt * 4)); my += (ty - my) * (1 - Math.exp(-dt * 4));
      const i = Math.min(S.length - 2, Math.floor(phase)), f = phase - i, t = smooth(0.1, 0.9, f), A = S[i], B = S[i + 1];
      const mix = (a, b) => a + (b - a) * t, ma = metrics(A), mb = metrics(B);
      const cx = mix(ma[0], mb[0]), cy = mix(ma[1], mb[1]), unit = mix(ma[2], mb[2]), par = mix(A.par, B.par);
      gl.bindBuffer(gl.ARRAY_BUFFER, A.buf); gl.vertexAttribPointer(locA, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.buf); gl.vertexAttribPointer(locB, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(U.uF, f); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uIntro, intro);
      gl.uniform2f(U.uSize, A.size, B.size);
      gl.uniform2f(U.uFuzz, A.fuzz || 0, B.fuzz || 0); gl.uniform2f(U.uBreath, A.breath || 0, B.breath || 0); gl.uniform2f(U.uPulse, A.pulse || 0, B.pulse || 0);
      gl.uniform2f(U.uCenter, cx / vw * 2 - 1, 1 - cy / vh * 2); gl.uniform2f(U.uUnit, unit * 2 / vw, unit * 2 / vh);
      gl.uniform1f(U.uYaw, mix(A.yaw, B.yaw) * Math.sin(time * 0.33) + mx * par);
      gl.uniform1f(U.uPitch, mix(A.pitch, B.pitch) + my * par * 0.5);
      gl.uniform3f(U.uMouse, mxp, myp, clamp(1 - (performance.now() - lastMove - 500) / 700));
      // the audit sweep restarts each time its station comes up
      const near = 1 - Math.min(1, Math.abs(phase - S.findIndex(q => q.scan)) * 2.5);
      scanT = near > 0 ? scanT + dt : 0;
      gl.uniform2f(U.uScan, A.scan || 0, B.scan || 0); gl.uniform1f(U.uScanT, scanT);
      // the real name, bars and photo fade in once the particles have settled on them
      const oName = smooth(0.78, 1, intro) * (1 - smooth(0.02, 0.2, phase));
      setO(nameEl, oName);
      const Z = S.length - 1, P = S[Z];
      if (phase > Z - 1.5) { const u = metrics(P)[2]; me.style.setProperty('--pw', (2 * P.hw * u).toFixed(1) + 'px'); me.style.setProperty('--ph', (2 * P.hh * u).toFixed(1) + 'px'); }
      setO(me, smooth(Z - 0.28, Z - 0.06, phase));
      // once the real name, dots or photo are up the particles get out of the way
      const oDots = CHECK ? 1 - smooth(0.05, 0.22, Math.abs(phase - 1)) : 0;
      if (CHECK) { setO(CHECK.dots, oDots); if (oDots < 0.02 && oDots === lastDots && CHECK.version !== dotsVersion) refreshDots(); lastDots = oDots; }
      const fade = (1 - smooth(Z - 0.2, Z - 0.03, phase)) * (1 - oName) * (1 - smooth(0.6, 1, oDots));
      // the pointer opens a hole in the solid name and the particles show through it
      const force = clamp(1 - (performance.now() - lastMove - 500) / 700), lens = oName * force;
      if (lens > 0.002 || lensOn) {
        lensOn = lens > 0.002; nameEl.classList.toggle('lens', lensOn);
        const b = nameEl.getBoundingClientRect();
        nameEl.style.setProperty('--hr', (lens * 0.23 * vh).toFixed(1) + 'px');
        nameEl.style.setProperty('--hx', ((mxp + 1) / 2 * vw - b.left).toFixed(1) + 'px'); nameEl.style.setProperty('--hy', ((1 - myp) / 2 * vh - b.top).toFixed(1) + 'px');
      }
      gl.uniform1f(U.uLens, lens);
      gl.uniform1f(U.uFade, fade);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (fade > 0.002 || lens > 0.002) gl.drawArrays(gl.POINTS, 0, N);
    }
    return { resize, step };
  }

  // ---------- Boot ----------
  let swarm = null;
  function layout() { sizeName(); sizeHeads(); if (swarm) swarm.resize(); }
  function boot() {
    sizeName();
    try { swarm = initSwarm(); } catch (err) { console.warn('swarm off', err); swarm = null; }
    if (!swarm) html.classList.add('no-gl');
    armCounts();
    layout();
    let rt = 0, lastW = innerWidth;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; layout(); } else if (swarm) swarm.resize(); }, 140); });
    let prev = performance.now();
    requestAnimationFrame(function frame(now) {
      const dt = Math.min(0.033, Math.max(0.001, (now - prev) / 1000)); prev = now;
      headsStep(); shotStep();
      if (swarm) swarm.step(dt, now / 1000);
      requestAnimationFrame(frame);
    });
  }
  const fontsReady = document.fonts && document.fonts.load ? document.fonts.load('800 100px Archivo').then(() => document.fonts.ready) : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]).then(() => {
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
  });
})();
