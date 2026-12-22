// The verifier. For each molecule: take its simulated vibrational frequencies, turn them into a heat capacity
// with ideal-gas statistical mechanics, and score the result against published reference data. Runs live in the browser.
// Data: check-data.js. Works with reduced motion and without WebGL.
(() => { // the nav steps aside while you read down and comes back when you scroll up
  const nav = document.getElementById('nav'); let last = scrollY;
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - last) < 6) return; nav.classList.toggle('away', y > last && y > 200); last = y; }, { passive: true });
})();
(() => {
  'use strict';
  const D = window.CHECK_DATA, root = document.getElementById('check');
  if (!D || !root) return;
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a, parent) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- The physics ----------
  const R = 8.314462618, C2 = 1.438776877; // J/mol K, and hc/k in cm K
  const TEMPS = [298.15, 500, 1000], S0 = 0.90, S1 = 1.04, TOL = 1;
  // Methanol's OH group turns against a three-fold barrier. Solve that rotor (energies in cm-1) and use it in place of the spring.
  // H = -F d2/dphi2 + V3/2 (1 - cos 3 phi) splits into three small tridiagonal blocks; eigenvalues by bisection.
  const V3 = 373.5, F = 27.65, LEVELS = [];
  for (const r of [0, 1, 2]) {
    const d = []; for (let j = -12; j <= 12; j++) d.push(F * (r + 3 * j) ** 2 + V3 / 2);
    const off2 = (V3 / 4) ** 2, below = x => { let n = 0, q = 1; for (let i = 0; i < d.length; i++) { q = d[i] - x - (i ? off2 / (q || 1e-12) : 0); if (q < 0) n++; } return n; };
    for (let k = 0; k < d.length; k++) { let a = -V3, b = 5e4; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (below(m) > k) b = m; else a = m; } LEVELS.push((a + b) / 2); }
  }
  const rotorCp = T => { const b = C2 / T, e0 = Math.min(...LEVELS); let z = 0, u = 0, v = 0; for (const e of LEVELS) { const x = (e - e0) * b, w = Math.exp(-x); z += w; u += x * w; v += x * x * w; } return v / z - (u / z) ** 2; };
  let spin = false; // the OH group: false = spring, true = rotor
  function cp(m, s, T) { // translation + rotation + pressure-volume work, then one harmonic term per vibration
    let c = m.linear ? 3.5 : 4, first = m.oh && spin;
    if (first) c += rotorCp(T); // replaces the lowest mode, which is the OH torsion
    for (const w of m.freq) { if (first) { first = false; continue; } const x = C2 * s * w / T, e = Math.exp(-x); c += x * x * e / ((1 - e) * (1 - e)); }
    return R * c;
  }
  const err = (m, s, t) => 100 * (cp(m, s, TEMPS[t]) / m.ref[t] - 1);
  const median = a => { const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
  const typical = (s, t) => median(D.map(m => Math.abs(err(m, s, t))));
  D.forEach(m => { m.oh = m.name === 'methanol'; m.freq.sort((a, b) => a - b); });
  const STEPS = 140;
  let curve, best;
  function curves() {
    curve = TEMPS.map((_, t) => Array.from({ length: STEPS + 1 }, (_, i) => typical(S0 + (S1 - S0) * i / STEPS, t)));
    best = curve.map(c => S0 + (S1 - S0) * c.indexOf(Math.min(...c)) / STEPS);
  }
  curves();

  // ---------- State ----------
  let s = 1, t = 1, shown = D.map(m => err(m, s, t)), xr = D.map(m => m.ref[t]);

  // ---------- Plot ----------
  const svg = $('ck-plot'), YMAX = 6, YMIN = -8;
  const gGrid = el('g', { class: 'ck-grid' }, svg), band = el('rect', { class: 'ck-band' }, svg), gText = el('g', { class: 'ck-text' }, svg), gDots = el('g', { class: 'ck-dots' }, svg);
  const dots = D.map((m, i) => el('circle', { class: 'ck-dot', 'data-i': i }, gDots));
  const spinI = D.findIndex(m => m.name === 'methanol'), note = el('text', { class: 'ck-note' }, gDots); note.textContent = 'Methanol';
  let W = 0, H = 0, L = 46, B = 40, r = 7, xlo = 0, xhi = 1;
  const X = v => L + 14 + (Math.log(v) - xlo) / (xhi - xlo) * (W - L - 28), Y = v => 8 + (YMAX - clamp(v, YMIN, YMAX)) / (YMAX - YMIN) * (H - B - 8);
  function range(tt) { const v = D.map(m => m.ref[tt]); return [Math.log(Math.min(...v) * 0.97), Math.log(Math.max(...v) * 1.03)]; }
  function axes() {
    gGrid.textContent = ''; gText.textContent = '';
    for (const v of [-8, -4, 0, 4]) {
      el('line', { x1: L, x2: W, y1: Y(v), y2: Y(v), class: v === 0 ? 'zero' : '' }, gGrid);
      el('text', { x: L - 10, y: Y(v) + 5, 'text-anchor': 'end' }, gText).textContent = v === 0 ? '0' : (v > 0 ? '+' : '\u2212') + Math.abs(v) + '%';
    }
    const ticks = [30, 40, 50, 60, 80, 100, 150, 200].filter(v => Math.log(v) >= xlo && Math.log(v) <= xhi);
    let last = -99;
    for (const v of ticks) { const x = X(v); if (x - last < 44) continue; last = x; el('text', { x, y: H - 20, 'text-anchor': 'middle' }, gText).textContent = v; }
    el('text', { x: W, y: H - 2, 'text-anchor': 'end' }, gText).textContent = 'Reference heat capacity, J/mol\u00B7K';
    band.setAttribute('x', L); band.setAttribute('width', Math.max(0, W - L)); band.setAttribute('y', Y(TOL)); band.setAttribute('height', Y(-TOL) - Y(TOL));
    el('text', { x: L, y: H - 2, class: 'ck-bandlabel' }, gText).textContent = W < 520 ? 'Band: within 1%' : 'Inside the shaded band passes: within 1%';
  }
  function drawDots() {
    for (let i = 0; i < D.length; i++) {
      const ok = Math.abs(shown[i]) <= TOL, d = dots[i];
      d.setAttribute('cx', X(xr[i]).toFixed(1)); d.setAttribute('cy', Y(shown[i]).toFixed(1)); d.setAttribute('r', ok ? r : r - 1);
      if (d._ok !== ok) { d._ok = ok; d.classList.toggle('bad', !ok); }
      if (i === spinI) { note.setAttribute('text-anchor', ok ? 'middle' : 'end'); note.setAttribute('x', X(xr[i]) - (ok ? 0 : 14)); note.setAttribute('y', ok ? Y(-TOL) + 20 : Y(shown[i]) + 5); note.style.opacity = ok && !spin ? 0 : 1; }
    }
  }

  // ---------- The valley: typical error against scale factor, with the handle riding on it ----------
  const vsvg = $('ck-valley'), range_ = $('ck-s'), PAD = 14;
  const vArea = el('path', { class: 'ck-varea' }, vsvg), vLine = el('path', { class: 'ck-vline' }, vsvg), vStem = el('line', { class: 'ck-vstem' }, vsvg), vBall = el('circle', { class: 'ck-vball', r: 9 }, vsvg);
  let vw = 0, vh = 0, vmax = 1, cv = curve[t].slice();
  const VX = v => PAD + (v - S0) / (S1 - S0) * (vw - 2 * PAD), VY = v => 12 + (1 - v / vmax) * (vh - 22);
  function drawValley() {
    let d = '';
    for (let i = 0; i <= STEPS; i++) d += (i ? 'L' : 'M') + VX(S0 + (S1 - S0) * i / STEPS).toFixed(1) + ' ' + VY(cv[i]).toFixed(1);
    vLine.setAttribute('d', d);
    vArea.setAttribute('d', d + `L${VX(S1).toFixed(1)} ${vh}L${VX(S0).toFixed(1)} ${vh}Z`);
    const k = (s - S0) / (S1 - S0) * STEPS, i = Math.min(STEPS - 1, Math.floor(k)), y = VY(cv[i] + (cv[i + 1] - cv[i]) * (k - i)), x = VX(s);
    vStem.setAttribute('x1', x); vStem.setAttribute('x2', x); vStem.setAttribute('y1', y); vStem.setAttribute('y2', vh);
    vBall.setAttribute('cx', x); vBall.setAttribute('cy', y);
  }

  // ---------- Readout ----------
  const outPass = $('ck-pass'), outErr = $('ck-err'), outS = $('ck-sval'), say = $('ck-say'), tbody = $('ck-rows'), table = $('ck-table');
  function sentence() {
    const d = s - best[t];
    if (Math.abs(s - 1) < 0.0026) return 'No correction. The simulated vibrations run stiff, so nearly every molecule comes out holding too little heat.';
    if (Math.abs(d) <= 0.006) return 'About as good as one number gets here. My group\u2019s benchmark settled on 0.96.' + (!spin && Math.abs(err(D[spinI], s, t)) > TOL ? ' Methanol still fails. Its OH group spins, and this model treats it as a spring.' : '');
    if (d < 0) return 'Too soft. Now most of them hold too much heat.';
    return 'Still too stiff. Keep going.';
  }
  let sayT = 0, lastSay = '';
  function readout(message) {
    const e = D.map(m => err(m, s, t)), pass = e.filter(v => Math.abs(v) <= TOL).length, med = median(e.map(Math.abs));
    outPass.textContent = pass; outErr.textContent = med.toFixed(1) + '%'; outS.textContent = s.toFixed(3);
    range_.value = s; range_.setAttribute('aria-valuetext', `Scale factor ${s.toFixed(3)}, ${pass} of ${D.length} pass`);
    clearTimeout(sayT); sayT = setTimeout(() => { const m = message || sentence(); if (m !== lastSay) { lastSay = m; say.textContent = m; } }, 90);
    if (table.open) rows();
  }
  function rows() {
    tbody.textContent = '';
    for (const m of D) {
      const c = cp(m, s, TEMPS[t]), e = err(m, s, t), tr = document.createElement('tr');
      for (const v of [m.name, c.toFixed(1), m.ref[t].toFixed(1), (e < 0 ? '\u2212' : '+') + Math.abs(e).toFixed(1) + '%', Math.abs(e) <= TOL ? 'Pass' : 'Fail']) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }
      tbody.appendChild(tr);
    }
  }
  table.addEventListener('toggle', () => { if (table.open) rows(); });

  // ---------- Moving things ----------
  let raf = 0;
  function animate(ms, fn, done) {
    cancelAnimationFrame(raf);
    if (still) { fn(1); if (done) done(); return; }
    const t0 = performance.now();
    raf = requestAnimationFrame(function f(now) {
      const k = clamp((now - t0) / ms, 0, 1); fn(k);
      if (k < 1) raf = requestAnimationFrame(f); else if (done) done();
    });
  }
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function setS(v) { s = clamp(v, S0, S1); cv = curve[t].slice(); shown = D.map(m => err(m, s, t)); drawDots(); drawValley(); readout(); }
  range_.min = S0; range_.max = S1; range_.step = 0.001; range_.value = s;
  range_.addEventListener('input', () => { cancelAnimationFrame(raf); setS(+range_.value); });
  $('ck-find').addEventListener('click', () => { // sweep the whole range, then settle on the lowest typical error
    const a = s, far = S0 + 0.012, goal = best[t];
    animate(2300, k => setS(k < 0.55 ? a + (far - a) * ease(k / 0.55) : far + (goal - far) * ease((k - 0.55) / 0.45)));
  });
  const rb = $('ck-rotor');
  rb.addEventListener('click', () => {
    const a = shown[spinI], c0 = cv.slice(), e0 = Math.abs(err(D[spinI], s, t));
    spin = !spin; rb.setAttribute('aria-pressed', spin); curves();
    const b = err(D[spinI], s, t);
    readout(spin ? `Methanol\u2019s OH is now a rotor turning over a barrier instead of a spring. Its error went from ${e0.toFixed(1)}% to ${Math.abs(b).toFixed(1)}%.` : '');
    animate(900, k => { const q = ease(k); shown[spinI] = a + (b - a) * q; cv = c0.map((v, i) => v + (curve[t][i] - v) * q); drawDots(); drawValley(); });
  });
  const tb = [...root.querySelectorAll('[data-t]')];
  tb.forEach(b => b.addEventListener('click', () => {
    const nt = +b.dataset.t; if (nt === t) return;
    const e0 = shown.slice(), x0 = xr.slice(), c0 = cv.slice(), r0 = [xlo, xhi], r1 = range(nt), m0 = vmax, m1 = Math.max(...curve[nt]);
    t = nt; tb.forEach(o => o.setAttribute('aria-pressed', o === b));
    const e1 = D.map(m => err(m, s, t)), x1 = D.map(m => m.ref[t]);
    readout();
    animate(700, k => {
      const q = ease(k), mix = (a, c) => a + (c - a) * q;
      xlo = mix(r0[0], r1[0]); xhi = mix(r0[1], r1[1]); vmax = mix(m0, m1);
      shown = e0.map((v, i) => mix(v, e1[i])); xr = x0.map((v, i) => mix(v, x1[i])); cv = c0.map((v, i) => mix(v, curve[t][i]));
      axes(); drawDots(); drawValley();
    });
  }));

  // ---------- Pointing at a dot ----------
  const tip = $('ck-tip'), box = svg.parentElement;
  let hot = -1;
  function point(i) {
    if (i === hot) return;
    if (hot >= 0) dots[hot].classList.remove('hot');
    hot = i;
    if (i < 0) { tip.hidden = true; return; }
    const m = D[i], c = cp(m, s, TEMPS[t]), e = err(m, s, t), x = X(xr[i]), y = Y(shown[i]);
    dots[i].classList.add('hot');
    tip.querySelector('b').textContent = m.name.charAt(0).toUpperCase() + m.name.slice(1);
    tip.querySelector('span').textContent = `Simulated ${c.toFixed(1)}, reference ${m.ref[t].toFixed(1)}. ${Math.abs(e) <= TOL ? 'Passes' : 'Fails'}, ${Math.abs(e).toFixed(1)}% ${e < 0 ? 'low' : 'high'}.`;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = clamp(x - w / 2, 0, W - w) + 'px'; tip.style.top = (y - h - 16 < 0 ? y + 16 : y - h - 16) + 'px';
  }
  function nearest(ev) {
    const b = svg.getBoundingClientRect(), px = ev.clientX - b.left, py = ev.clientY - b.top; let bi = -1, bd = 26 * 26;
    for (let i = 0; i < D.length; i++) { const dx = X(xr[i]) - px, dy = Y(shown[i]) - py, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } }
    return bi;
  }
  box.addEventListener('pointermove', ev => point(nearest(ev)));
  box.addEventListener('pointerdown', ev => point(nearest(ev)));
  box.addEventListener('pointerleave', () => point(-1));

  // ---------- Size, and what the particle swarm needs to know ----------
  function layout() {
    W = box.clientWidth; H = box.clientHeight; r = W < 520 ? 5.5 : 7.5; L = W < 520 ? 40 : 50;
    vw = vsvg.parentElement.clientWidth; vh = vsvg.parentElement.clientHeight;
    [xlo, xhi] = range(t); vmax = Math.max(...curve[t]);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); vsvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    axes(); drawDots(); drawValley(); readout();
  }
  document.querySelectorAll('[data-ck-n]').forEach(e => { e.textContent = D.length; });
  layout();
  new ResizeObserver(() => layout()).observe(box);
  window.CHECK = {
    cp, rotorCp: T => R * rotorCp(T),
    el: box, dots: gDots,
    points: () => { const b = box.getBoundingClientRect(); return { w: b.width, h: b.height, r, p: D.map((_, i) => [X(xr[i]), Y(shown[i]), Math.abs(shown[i]) <= TOL ? 0 : 1]) }; },
    get version() { return s.toFixed(3) + '|' + t + spin; }
  };
})();
