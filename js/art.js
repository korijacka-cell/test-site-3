/* Stitchboard: artwork helpers.
   Text rendering (straight + curved), method looks (embroidery, puff, metallic),
   background removal, and small garment icons. Shared by every page. */
(function (global) {
  'use strict';

  const FONTS = {
    collegiate: { label: 'Collegiate', css: 'Graduate, "Archivo Black", Georgia, serif', weight: 400 },
    block: { label: 'Block', css: '"Archivo Black", Impact, "Arial Black", sans-serif', weight: 400 },
    condensed: { label: 'Condensed', css: 'Oswald, "Arial Narrow", sans-serif', weight: 700 },
    script: { label: 'Script', css: 'Pacifico, "Brush Script MT", cursive', weight: 400 },
    marker: { label: 'Marker', css: '"Permanent Marker", "Comic Sans MS", cursive', weight: 400 }
  };

  const fontsReady = (document.fonts && document.fonts.load)
    ? Promise.all(Object.values(FONTS).map(f => document.fonts.load(`${f.weight} 48px ${f.css}`).catch(() => null)))
        .then(() => true).catch(() => true)
    : Promise.resolve(true);

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  /* Trim transparent edges. Returns {canvas, x, y} */
  function trim(canvas, pad = 0) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const d = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return { canvas: mk(2, 2), x: 0, y: 0 };
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const out = mk(x1 - x0 + 1, y1 - y0 + 1);
    out.getContext('2d').drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return { canvas: out, x: x0, y: y0 };
  }

  /* ---------- Text ---------- */
  const textCache = new Map();
  function renderText(el, ppi) {
    const f = FONTS[el.font] || FONTS.block;
    const key = [el.text, el.font, el.size, el.arc, el.fill, el.outline, el.outlineW, ppi].join('|');
    if (textCache.has(key)) return textCache.get(key);
    const capPx = (el.size || 1) * ppi;
    const fpx = capPx / 0.72;
    const strokePx = el.outline && el.outline !== 'none' ? Math.max(1, (el.outlineW || 0.06) * ppi) : 0;
    const chars = [...(el.text || ' ')];
    const meas = mk(4, 4).getContext('2d');
    meas.font = `${f.weight} ${fpx}px ${f.css}`;
    const track = fpx * 0.03;
    const widths = chars.map(ch => meas.measureText(ch).width + track);
    const total = widths.reduce((a, b) => a + b, 0);
    const arc = (el.arc || 0) * Math.PI / 180;
    const pad = fpx + strokePx * 2 + 8;
    let c, ctx;
    const style = (cx) => {
      cx.font = `${f.weight} ${fpx}px ${f.css}`;
      cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      cx.lineJoin = 'round'; cx.miterLimit = 2;
      cx.fillStyle = el.fill || '#ffffff';
      cx.strokeStyle = el.outline || '#000';
      cx.lineWidth = strokePx * 2;
    };
    if (Math.abs(arc) < 0.02) {
      c = mk(total + pad * 2, fpx * 1.6 + pad * 2); ctx = c.getContext('2d'); style(ctx);
      let x = pad;
      const base = pad + fpx * 1.1;
      chars.forEach((ch, i) => {
        const cxp = x + widths[i] / 2;
        if (strokePx) ctx.strokeText(ch, cxp, base);
        x += widths[i];
      });
      x = pad;
      chars.forEach((ch, i) => { ctx.fillText(ch, x + widths[i] / 2, base); x += widths[i]; });
    } else {
      const R = total / Math.abs(arc);
      const W = 2 * R * Math.sin(Math.min(Math.PI, Math.abs(arc)) / 2) + pad * 2 + fpx;
      const H = R * (1 - Math.cos(Math.min(Math.PI, Math.abs(arc)) / 2)) + fpx * 1.6 + pad * 2;
      c = mk(W, H); ctx = c.getContext('2d'); style(ctx);
      const up = arc > 0;
      const cx = W / 2;
      const cy = up ? pad + fpx * 1.1 + R : H - pad - fpx * 0.25 - R;
      const draw = (stroke) => {
        let acc = 0;
        chars.forEach((ch, i) => {
          const mid = acc + widths[i] / 2;
          const th = (mid / R) - Math.abs(arc) / 2;
          ctx.save();
          if (up) { ctx.translate(cx + R * Math.sin(th), cy - R * Math.cos(th)); ctx.rotate(th); }
          else { ctx.translate(cx + R * Math.sin(th), cy + R * Math.cos(th)); ctx.rotate(-th); }
          if (stroke) ctx.strokeText(ch, 0, 0); else ctx.fillText(ch, 0, 0);
          ctx.restore();
          acc += widths[i];
        });
      };
      if (strokePx) draw(true);
      draw(false);
    }
    const t = trim(c, 2).canvas;
    const out = { canvas: t, wIn: t.width / ppi, hIn: t.height / ppi };
    if (textCache.size > 200) textCache.clear();
    textCache.set(key, out);
    return out;
  }

  fontsReady.then(() => textCache.clear());

  /* ---------- Method looks ---------- */
  let satin = null;
  function satinPattern(ctx) {
    if (!satin) {
      satin = mk(10, 10);
      const s = satin.getContext('2d');
      s.strokeStyle = 'rgba(255,255,255,0.55)'; s.lineWidth = 1.2;
      for (let i = -10; i < 20; i += 3.3) { s.beginPath(); s.moveTo(i, 0); s.lineTo(i + 10, 10); s.stroke(); }
      s.strokeStyle = 'rgba(0,0,0,0.45)'; s.lineWidth = 0.8;
      for (let i = -8.4; i < 20; i += 3.3) { s.beginPath(); s.moveTo(i, 0); s.lineTo(i + 10, 10); s.stroke(); }
    }
    return ctx.createPattern(satin, 'repeat');
  }

  /* Takes artwork canvas, returns canvas with the look of the decoration method */
  function applyLook(src, method, printType) {
    const pt = (printType || '').toLowerCase();
    const c = mk(src.width, src.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(src, 0, 0);
    if (method === 'embroidery' && !pt.includes('patch')) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = pt.includes('puff') ? 0.5 : 0.38;
      ctx.fillStyle = satinPattern(ctx);
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalAlpha = 1;
      // inner shading for a raised thread edge
      const g = ctx.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    } else if (pt.includes('metallic') || pt.includes('glitter')) {
      ctx.globalCompositeOperation = 'source-atop';
      const g = ctx.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.45, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0.35)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
      if (pt.includes('glitter')) {
        for (let i = 0; i < c.width * c.height / 60; i++) {
          ctx.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.25)';
          ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 1.4, 1.4);
        }
      }
    } else if (pt.includes('water') || pt.includes('discharge')) {
      // soft hand: the fabric shows through slightly
      const o = mk(c.width, c.height); const ox = o.getContext('2d');
      ox.globalAlpha = 0.86; ox.drawImage(c, 0, 0); return o;
    }
    return c;
  }
  function raised(method, printType) {
    const pt = (printType || '').toLowerCase();
    if (pt.includes('puff') || pt.includes('high density')) return 2.2;
    if (method === 'embroidery') return pt.includes('patch') ? 2.6 : 1.3;
    if (method === 'vinyl') return 0.6;
    return 0;
  }

  /* ---------- Background removal ---------- */
  function colorDist(d, i, c) {
    const dr = d[i] - c[0], dg = d[i + 1] - c[1], db = d[i + 2] - c[2];
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.7;
  }
  function borderColor(d, w, h) {
    const counts = new Map(); let best = null, bestN = 0;
    const take = (x, y) => {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 20) return;
      const k = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4);
      const n = (counts.get(k) || 0) + 1; counts.set(k, n);
      if (n > bestN) { bestN = n; best = [d[i], d[i + 1], d[i + 2]]; }
    };
    for (let x = 0; x < w; x += 2) { take(x, 0); take(x, h - 1); }
    for (let y = 0; y < h; y += 2) { take(0, y); take(w - 1, y); }
    return best || [255, 255, 255];
  }
  /* opts: {tol 0-100, mode 'edges'|'all', color [r,g,b]|null} */
  function removeBackground(img, opts) {
    const max = 1400;
    let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const s = Math.min(1, max / Math.max(w, h));
    w = Math.round(w * s); h = Math.round(h * s);
    const c = mk(w, h); const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h); const d = id.data;
    const col = opts.color || borderColor(d, w, h);
    const tol = (opts.tol ?? 30) * 2.2;
    const soft = tol * 0.6;
    if (opts.mode === 'all') {
      for (let i = 0; i < d.length; i += 4) {
        const dist = colorDist(d, i, col);
        if (dist < tol) d[i + 3] = 0;
        else if (dist < tol + soft) d[i + 3] = Math.min(d[i + 3], 255 * (dist - tol) / soft);
      }
    } else {
      const seen = new Uint8Array(w * h);
      const stack = [];
      const push = (x, y) => { const p = y * w + x; if (!seen[p]) { seen[p] = 1; stack.push(p); } };
      for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
      for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
      while (stack.length) {
        const p = stack.pop(); const i = p * 4;
        const dist = colorDist(d, i, col);
        if (d[i + 3] > 0 && dist >= tol + soft) continue;
        if (dist < tol || d[i + 3] === 0) d[i + 3] = 0;
        else { d[i + 3] = Math.min(d[i + 3], 255 * (dist - tol) / soft); continue; }
        const x = p % w, y = (p / w) | 0;
        if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y);
        if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
      }
    }
    ctx.putImageData(id, 0, 0);
    return trim(c, 2).canvas;
  }

  function loadImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  }
  /* downscale a canvas/img to a PNG dataURL with max side */
  function toDataURL(source, maxSide = 900, type = 'image/png', q = 0.9) {
    const w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
    const s = Math.min(1, maxSide / Math.max(w, h));
    const c = mk(w * s, h * s);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return { src: c.toDataURL(type, q), w: c.width, h: c.height };
  }

  /* ---------- Generated sample artwork (fictional brands) ---------- */
  function starPath(ctx, cx, cy, ro, ri, pts = 5) {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 ? ri : ro; const a = -Math.PI / 2 + i * Math.PI / pts;
      ctx[i ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    ctx.closePath();
  }
  const samples = {
    star(fill = '#F4C430', stroke = '#C8102E') {
      const c = mk(600, 580); const x = c.getContext('2d');
      starPath(x, 300, 310, 280, 118); x.lineJoin = 'round';
      x.lineWidth = 34; x.strokeStyle = stroke; x.stroke();
      x.fillStyle = fill; x.fill();
      starPath(x, 300, 310, 200, 84); x.lineWidth = 10; x.strokeStyle = '#ffffff'; x.stroke();
      return trim(c, 4).canvas;
    },
    roofing() {
      const c = mk(700, 700); const x = c.getContext('2d');
      x.fillStyle = '#B5121B'; x.beginPath(); x.arc(350, 350, 330, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(350, 350, 290, 0, 7); x.fill();
      x.fillStyle = '#1B2A4A'; x.beginPath(); x.arc(350, 350, 270, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 34; x.lineJoin = 'miter';
      x.beginPath(); x.moveTo(170, 360); x.lineTo(350, 200); x.lineTo(530, 360); x.stroke();
      x.beginPath(); x.moveTo(230, 430); x.lineTo(350, 325); x.lineTo(470, 430); x.stroke();
      x.fillStyle = '#fff'; x.font = '400 64px "Archivo Black", Impact, sans-serif'; x.textAlign = 'center';
      x.fillText('CARDINAL', 350, 530); x.font = '700 40px Oswald, sans-serif'; x.fillText('ROOFING CO.', 350, 578);
      return trim(c, 2).canvas;
    },
    soccer() {
      const c = mk(600, 700); const x = c.getContext('2d');
      x.beginPath(); x.moveTo(300, 20); x.lineTo(570, 90); x.lineTo(560, 380);
      x.quadraticCurveTo(540, 580, 300, 680); x.quadraticCurveTo(60, 580, 40, 380); x.lineTo(30, 90); x.closePath();
      x.fillStyle = '#0B6E4F'; x.fill(); x.lineWidth = 22; x.strokeStyle = '#F2F2F2'; x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(300, 330, 120, 0, 7); x.fill();
      x.fillStyle = '#111'; starPath(x, 300, 330, 46, 46, 5); x.fill();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; x.beginPath(); x.arc(300 + 100 * Math.cos(a), 330 + 100 * Math.sin(a), 24, 0, 7); x.fill(); }
      x.fillStyle = '#fff'; x.font = '400 62px Graduate, Georgia, serif'; x.textAlign = 'center';
      x.fillText('SOUTHPOINT', 300, 130); x.font = '700 54px Oswald, sans-serif'; x.fillText('UNITED FC', 300, 540);
      return trim(c, 2).canvas;
    },
    bakery() {
      const c = mk(800, 520); const x = c.getContext('2d');
      x.fillStyle = '#F7EBDD'; x.beginPath(); x.ellipse(400, 260, 380, 240, 0, 0, 7); x.fill();
      x.strokeStyle = '#6B3E26'; x.lineWidth = 14; x.stroke();
      x.fillStyle = '#6B3E26'; x.font = '400 120px Pacifico, cursive'; x.textAlign = 'center';
      x.fillText('Oak & Ember', 400, 260);
      x.font = '700 50px Oswald, sans-serif'; x.fillText('B A K E H O U S E', 400, 360);
      return trim(c, 2).canvas;
    },
    fiveK() {
      const c = mk(900, 700); const x = c.getContext('2d');
      x.fillStyle = '#0E7C86'; x.font = '400 300px "Archivo Black", Impact, sans-serif'; x.textAlign = 'center';
      x.fillText('5K', 450, 380);
      x.strokeStyle = '#F28C28'; x.lineWidth = 26; x.beginPath(); x.moveTo(90, 450); x.bezierCurveTo(300, 400, 600, 520, 810, 450); x.stroke();
      x.fillStyle = '#1A1A1A'; x.font = '700 70px Oswald, sans-serif'; x.fillText('RIVERBEND FUN RUN', 450, 570);
      x.font = '700 46px Oswald, sans-serif'; x.fillStyle = '#F28C28'; x.fillText('SPRING 2027', 450, 640);
      return trim(c, 2).canvas;
    },
    dental() {
      const c = mk(600, 600); const x = c.getContext('2d');
      x.fillStyle = '#2E86DE';
      x.beginPath(); x.moveTo(180, 120); x.bezierCurveTo(240, 80, 300, 130, 300, 130); x.bezierCurveTo(300, 130, 360, 80, 420, 120);
      x.bezierCurveTo(500, 170, 470, 280, 440, 330); x.bezierCurveTo(410, 400, 410, 470, 380, 480); x.bezierCurveTo(340, 490, 330, 380, 300, 380);
      x.bezierCurveTo(270, 380, 260, 490, 220, 480); x.bezierCurveTo(190, 470, 190, 400, 160, 330); x.bezierCurveTo(130, 280, 100, 170, 180, 120); x.fill();
      x.fillStyle = '#1B2A4A'; x.font = '700 70px Oswald, sans-serif'; x.textAlign = 'center'; x.fillText('LONE OAK', 300, 560);
      return trim(c, 2).canvas;
    },
    taco() {
      const c = mk(700, 600); const x = c.getContext('2d');
      x.fillStyle = '#2D6A4F'; x.beginPath(); x.arc(350, 300, 280, Math.PI, 0); x.closePath(); x.fill();
      x.fillStyle = '#F4A259'; x.beginPath(); x.arc(350, 300, 230, Math.PI, 0); x.closePath(); x.fill();
      x.fillStyle = '#2D6A4F'; x.font = '400 92px Pacifico, cursive'; x.textAlign = 'center'; x.fillText('Salsa Verde', 350, 420);
      x.font = '700 48px Oswald, sans-serif'; x.fillText('TAQUERÍA', 350, 490);
      return trim(c, 2).canvas;
    },
    hoops() {
      const c = mk(700, 700); const x = c.getContext('2d');
      x.fillStyle = '#E8590C'; x.beginPath(); x.arc(350, 320, 230, 0, 7); x.fill();
      x.strokeStyle = '#111'; x.lineWidth = 14;
      x.beginPath(); x.arc(350, 320, 230, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(120, 320); x.lineTo(580, 320); x.stroke();
      x.beginPath(); x.moveTo(350, 90); x.lineTo(350, 550); x.stroke();
      x.beginPath(); x.ellipse(350, 320, 120, 230, 0, 0, 7); x.stroke();
      x.fillStyle = '#111'; x.font = '400 78px "Archivo Black", Impact, sans-serif'; x.textAlign = 'center';
      x.fillText('WESTSIDE', 350, 650);
      return trim(c, 2).canvas;
    }
  };

  /* ---------- Garment icons (flat SVG, used in lists) ---------- */
  const ICONS = {
    tee: 'M22 8 L12 12 L4 26 L11 30 L15 24 L15 56 L49 56 L49 24 L53 30 L60 26 L52 12 L42 8 Q32 16 22 8 Z',
    polo: 'M23 8 L12 12 L5 25 L12 29 L15 23 L15 56 L49 56 L49 23 L52 29 L59 25 L52 12 L41 8 L37 14 L32 22 L27 14 Z',
    hoodie: 'M22 9 L12 13 L4 52 L11 54 L16 26 L16 57 L48 57 L48 26 L53 54 L60 52 L52 13 L42 9 Q32 18 22 9 Z',
    shorts: 'M16 12 L48 12 L51 26 L55 52 L36 54 L32 34 L28 54 L9 52 L13 26 Z',
    hat: 'M10 40 Q12 14 32 12 Q52 14 54 40 Z M8 40 L56 40 Q60 46 52 48 L12 48 Q4 46 8 40 Z'
  };
  function lum(hex) {
    const n = parseInt((hex || '#888').slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function shade(hex, amt) {
    const n = parseInt((hex || '#888888').slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  function icon(type, hex) {
    const stroke = lum(hex) > 0.75 ? '#9aa0ad' : shade(hex, -0.35);
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${ICONS[type] || ICONS.tee}" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }

  global.Art = { FONTS, fontsReady, mk, trim, renderText, applyLook, raised, removeBackground, loadImage, toDataURL, samples, icon, lum, shade, starPath };
})(window);
