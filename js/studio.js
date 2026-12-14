(async function () {
  'use strict';
  const S = Store, { $, $$, esc, shell, toast, dialog, confirmBox, methodChip, hashId, remember } = UI;
  await S.ready();
  shell('studio');
  const app = $('#app');
  const m = /^(BE-\d+)(?:-i(\d+))?$/.exec(hashId());
  let job = m ? S.job(m[1]) : null;
  let idx = m && m[2] ? Math.max(0, +m[2] - 1) : 0;
  const sandbox = !job;
  if (sandbox) {
    job = S.newJob();
    const it = job.items[0]; Object.assign(it, { style: 'Gildan 64000 Softstyle', colorName: 'Royal', color: '#2b4fb3', fabric: '100% cotton' });
    const z = S.zone('tee', 'ff');
    if (S.asset('a_allstarsstar')) it.elements.push({ id: S.uid('e'), type: 'image', assetId: 'a_allstarsstar', zone: 'ff', surface: 'front', x: z.x, y: z.y + 0.5, w: 8, rot: 0, method: 'screen', printType: 'Plastisol (standard)', colorCount: 3, colors: '', underbase: 'Yes', placement: '', notes: '' });
  } else remember('job', job.id);
  if (idx >= job.items.length) idx = 0;
  window.addEventListener('hashchange', () => location.reload());
  const locked = !!(job.approval && job.approval.status === 'approved');
  let item = job.items[idx];
  let sel = item.elements[0] ? item.elements[0].id : null;
  let saveT = null;

  app.innerHTML = `
    <div class="page-h">
      <div style="min-width:0"><p class="eyebrow">${sandbox ? 'Quick mockup · not saved to a job yet' : `<a href="job.html#${job.id}">${job.id}</a> · ${esc(job.customer.org && job.customer.org !== 'N/A' ? job.customer.org : job.customer.name)}`}</p>
        <h1>3D mockup studio</h1>
        <p class="muted">Drag a logo on the garment to move it. Sizes are real inches, and they flow straight onto the work order.</p></div>
      <div class="actions">${sandbox ? '<button class="btn primary" id="start-order">Start a work order with this</button>'
        : `<a class="btn" href="job.html#${job.id}">Back to ticket</a><button class="btn primary" id="save" ${locked ? 'disabled' : ''}>Save mockup to ${job.id}</button>`}</div>
    </div>
    ${locked ? `<div class="callout good" style="margin-bottom:14px"><span><b>Approved by ${esc(job.approval.by)}. This mockup is locked.</b> Production is working from it. To change anything, use Request revision on the job ticket.</span></div>` : ''}
    <div class="studio">
      <aside class="side left"><section class="panel"><div class="panel-b" id="left"></div></section></aside>
      <div class="stage3d" id="stage">
        <span class="badge" id="hint"></span>
        <div class="views" id="views">${[['front', 'Front'], ['back', 'Back'], ['three', '3/4'], ['left', 'Left'], ['right', 'Right']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}<button type="button" data-spin>Spin</button><button type="button" data-zones>Print areas</button></div>
      </div>
      <aside class="side right" id="right"></aside>
    </div>`;

  const viewer = new MockupViewer($('#stage'), { interactive: true, locked, startView: 'three' });
  window.studioViewer = viewer;
  viewer.onSelect = (id) => { sel = id; renderRight(); };
  viewer.onDrag = () => { updateReadout(); };
  viewer.onDragEnd = () => { touch(); };
  viewer.onSpinChange = (on) => $('#views [data-spin]').classList.toggle('on', on);
  $('#views').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.spin !== undefined) { const on = !viewer.controls.autoRotate; viewer.spin(on); b.classList.toggle('on', on); return; }
    if (b.dataset.zones !== undefined) { viewer.showZones = !viewer.showZones; b.classList.toggle('on', viewer.showZones); viewer.redraw(); return; }
    viewer.setView(b.dataset.v);
  });

  const selEl = () => item.elements.find(e => e.id === sel) || null;
  function touch(full) {
    item.snapsStale = true;
    if (!sandbox) { clearTimeout(saveT); saveT = setTimeout(() => S.putJob(job), 400); }
    viewer.redraw();
    if (full) renderRight(); else updateReadout();
  }
  function viewFor(el) {
    if (!el) return 'three';
    if (el.surface === 'back') return 'back';
    if (/^(ls)$/.test(el.zone)) return 'left';
    if (/^(rs)$/.test(el.zone)) return 'right';
    if (el.zone === 'ba') return 'back';
    return 'front';
  }

  /* ---------- left: item + garment ---------- */
  function renderLeft() {
    const c = S.CATALOG[item.garment];
    $('#left').innerHTML = `
      ${job.items.length > 1 || !sandbox ? `<div><p class="eyebrow" style="margin-bottom:6px">Items on this order</p><div class="tabs">${job.items.map((it, i) => `<button type="button" class="${i === idx ? 'on' : ''}" data-item="${i}">${Art.icon(it.garment, it.color)}${S.CATALOG[it.garment].label}</button>`).join('')}${locked ? '' : '<button type="button" data-additem title="Add an item">+ Item</button>'}</div></div>` : ''}
      <div><p class="eyebrow" style="margin-bottom:6px">Garment</p><div class="garments">${Object.entries(S.CATALOG).map(([k, g]) => `<button type="button" class="${k === item.garment ? 'on' : ''}" data-g="${k}" ${locked ? 'disabled' : ''}>${Art.icon(k, k === item.garment ? item.color : '#c9cdd6')}${g.label}</button>`).join('')}</div></div>
      <label class="f">Brand / style<select id="style" ${locked ? 'disabled' : ''}><option value="">Choose a style</option>${c.styles.map(s => `<option ${s === item.style ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <div><p class="eyebrow" style="margin-bottom:6px">${item.garment === 'hat' ? 'Front panels and brim' : 'Garment color'} · <span style="text-transform:none;letter-spacing:0;color:var(--ink)">${esc(item.colorName || 'not set')}</span></p>
        <div class="colors">${S.COLORS.map(([n, h]) => `<button type="button" title="${n}" aria-label="${n}" style="background:${h}" class="${h === item.color ? 'on' : ''}" data-c="${h}" data-n="${n}" ${locked ? 'disabled' : ''}></button>`).join('')}</div>
        <div class="field-row" style="margin-top:8px"><input type="color" id="cpick" value="${item.color}" aria-label="Custom color" ${locked ? 'disabled' : ''}><input id="cname" value="${esc(item.colorName)}" placeholder="Color name, e.g. Heather Navy" aria-label="Color name" ${locked ? 'disabled' : ''}></div></div>
      ${item.garment === 'hat' ? `<div><p class="eyebrow" style="margin-bottom:6px">Mesh back</p><div class="field-row"><input type="color" id="c2" value="${item.color2 || item.color}" ${locked ? 'disabled' : ''} aria-label="Mesh back color"><button class="btn sm" id="c2same" type="button" ${locked ? 'disabled' : ''}>Solid hat (no mesh)</button></div></div>` : ''}
      <p class="small muted">${S.CATALOG[item.garment].label} sizes: ${c.sizes.join(', ')}. Quantities go on the <a href="${sandbox ? '#' : 'order.html#' + job.id}">work order</a>.</p>`;
    const L = $('#left');
    L.onclick = async (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.item !== undefined) { location.hash = `${job.id}-i${+t.dataset.item + 1}`; return; }
      if (t.dataset.additem !== undefined) { if (sandbox) { toast('Start a work order first, then add more items.'); return; } job.items.push(S.blankItem('tee')); S.putJob(job); location.hash = `${job.id}-i${job.items.length}`; return; }
      if (t.dataset.g) {
        const g = t.dataset.g; if (g === item.garment) return;
        if (item.elements.length && !(await confirmBox(`Switch to ${S.CATALOG[g].label}?`, 'Logos move to the closest matching print areas on the new garment.', 'Switch'))) return;
        const old = item.garment; item.garment = g; item.style = '';
        const sizes = {}; S.CATALOG[g].sizes.forEach(s => sizes[s] = item.sizes[s] ?? ''); item.sizes = sizes;
        item.elements.forEach(el => {
          const z = S.zone(g, el.zone) || S.ZONES[g].find(q => q.surface === el.surface) || S.ZONES[g][0];
          Object.assign(el, { zone: z.id, surface: z.surface, x: z.x, y: z.y });
          const b = S.elBox(el); if (b.w > z.max[0]) scaleEl(el, z.max[0] / b.w);
          if (g === 'hat' && el.method === 'screen') el.method = 'embroidery', el.printType = 'Flat embroidery';
        });
        load(); touch(true); return;
      }
      if (t.dataset.c) { item.color = t.dataset.c; item.colorName = t.dataset.n; if (!item.color2 && item.garment === 'hat') item.color2 = ''; rebuild(); }
      if (t.id === 'c2same') { item.color2 = ''; rebuild(); }
    };
    const st = $('#style'); st.onchange = () => { item.style = st.value; if (item.garment === 'hat') rebuild(); else touch(); };
    $('#cpick').oninput = (e) => { item.color = e.target.value; if (!$('#cname').value || /^Custom/.test(item.colorName)) { item.colorName = 'Custom ' + e.target.value.toUpperCase(); } rebuildSoon(); };
    $('#cname').oninput = (e) => { item.colorName = e.target.value; touch(); };
    const c2 = $('#c2'); if (c2) c2.oninput = (e) => { item.color2 = e.target.value; rebuildSoon(); };
  }
  let rb = null;
  function rebuildSoon() { clearTimeout(rb); rb = setTimeout(rebuild, 120); }
  function rebuild() { viewer.setItem(item, { keepCamera: true }); viewer.selected = sel; viewer.ready(); renderLeft(); touch(); }

  /* ---------- right: artwork + selected ---------- */
  function scaleEl(el, f) {
    if (el.type === 'text') el.size = S.round(el.size * f, 3); else el.w = S.round(el.w * f, 2);
  }
  function addElement(base) {
    const used = new Set(item.elements.map(e => e.zone));
    const zs = S.ZONES[item.garment];
    const z = zs.find(q => !used.has(q.id)) || zs[0];
    const el = Object.assign({ id: S.uid('e'), type: 'image', zone: z.id, surface: z.surface, x: z.x, y: z.y, w: z.w, rot: 0,
      method: item.garment === 'hat' ? 'embroidery' : 'dtf', printType: item.garment === 'hat' ? 'Flat embroidery' : 'Standard DTF', colorCount: '', colors: '', underbase: '', placement: '', notes: '' }, base);
    if (el.type === 'text' && item.garment === 'hat') el.size = 0.42;
    item.elements.push(el); sel = el.id;
    viewer.selected = sel; viewer.setView(viewFor(el)); viewer.ready();
    S.log(job, 'Added print location', `${S.zone(item.garment, el.zone).label}`);
    touch(true);
  }
  async function addArt(file) {
    const id = await ArtFlow.fromFile(file); if (!id) return;
    const a = S.asset(id);
    addElement({ type: 'image', assetId: id });
    const el = selEl(); const z = S.zone(item.garment, el.zone);
    const ratio = a.h / a.w; if (el.w * ratio > z.max[1]) el.w = S.round(z.max[1] / ratio, 2);
    touch(true); toast('Artwork added. Drag it on the garment to place it.');
  }

  function layerThumb(el) {
    if (el.type === 'text') return `<span style="font:700 10px var(--f-body);color:${el.fill};text-shadow:0 0 2px #000">Aa</span>`;
    const a = S.asset(el.assetId); return a ? `<img src="${a.src}" alt="">` : '';
  }
  function renderRight() {
    const el = selEl();
    viewer.selected = sel; viewer.redraw();
    const zs = S.ZONES[item.garment];
    const R = $('#right');
    R.innerHTML = `
      ${locked ? '' : `<section class="panel"><div class="panel-b">
        <label class="drop" id="drop" tabindex="0"><b>Upload a logo</b> or drop it here<br><span class="small muted">PNG, JPG, WEBP or SVG. You can remove the background next.</span></label>
        <button class="btn" id="add-text" type="button">Add text (straight or curved)</button>
      </div></section>`}
      <section class="panel"><div class="panel-h"><h3>Print locations</h3><span class="count">${item.elements.length}</span></div><div class="panel-b">
        ${item.elements.length ? `<div class="layers">${item.elements.map(e => { const z = S.zone(item.garment, e.zone); return `<button type="button" class="layer ${e.id === sel ? 'on' : ''}" data-l="${e.id}"><span class="lt">${layerThumb(e)}</span><span style="min-width:0"><b>${esc(z ? z.label : e.zone)}</b><small>${['method', 'printType', 'colorCount', 'colors', 'underbase', 'placement', 'notes'].some(k => e[k] === '' || e[k] == null) ? '<span style="color:var(--warn)">Needs details on the work order</span>' : e.type === 'text' ? '“' + esc(e.text) + '”' : esc((S.asset(e.assetId) || {}).name || 'art')}</small></span>${methodChip(e.method)}</button>`; }).join('')}</div>` : '<div class="empty">No artwork yet. Upload a logo to start.</div>'}
      </div></section>
      ${el ? editor(el, zs) : ''}`;
    R.onclick = onRightClick;
    R.oninput = onRightInput;
    R.onchange = onRightInput;
    const drop = $('#drop');
    if (drop) {
      drop.onclick = async () => { const f = await ArtFlow.pickFile(); if (f) addArt(f); };
      drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop.click(); } };
      drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) addArt(f); };
    }
    updateReadout();
  }
  function editor(el, zs) {
    const z = S.zone(item.garment, el.zone); const dis = locked ? 'disabled' : '';
    const M = S.METHODS[el.method];
    const b = S.elBox(el);
    const maxW = Math.max(z.max[0] * 1.4, b.w);
    return `<section class="panel"><div class="panel-h"><h3>Selected print</h3><div class="actions">${locked ? '' : '<button class="btn sm" data-a="dup" type="button">Duplicate</button><button class="btn sm danger" data-a="del" type="button">Delete</button>'}</div></div><div class="panel-b">
      <div><p class="eyebrow" style="margin-bottom:6px">Location</p><div class="zone-btns">${zs.map(q => `<button type="button" class="${q.id === el.zone ? 'on' : ''}" data-z="${q.id}" ${dis}>${q.label}</button>`).join('')}</div></div>
      <div class="readout"><div><span>Width</span><b id="ro-w">${S.round(b.w, 2)}"</b></div><div><span>Height</span><b id="ro-h">${S.round(b.h, 2)}"</b></div><div><span>Max</span><b>${z.max[0]}×${z.max[1]}"</b></div></div>
      <p class="small muted" id="ro-pos"></p>
      <div id="ro-warn"></div>
      <label class="f">Print width (inches)<div class="field-row"><input type="range" id="w-range" min="0.5" max="${S.round(maxW, 1)}" step="0.05" value="${S.round(b.w, 2)}" ${dis}><input type="number" id="w-num" min="0.3" max="20" step="0.05" value="${S.round(b.w, 2)}" style="width:84px" inputmode="decimal" ${dis}></div></label>
      <label class="f">Rotation<div class="field-row"><input type="range" id="rot" min="-45" max="45" step="1" value="${el.rot || 0}" ${dis}><span class="mono" style="width:44px;align-self:center">${el.rot || 0}°</span></div></label>
      <div class="actions">${locked ? '' : `<button class="btn sm" data-a="center" type="button">Center in ${esc(z.label.toLowerCase())}</button>${['←', '↑', '↓', '→'].map(a => `<button class="btn sm" data-nudge="${a}" type="button" aria-label="Nudge ${a}">${a}</button>`).join('')}`}</div>
      ${el.type === 'text' ? `
        <label class="f">Text<input id="t-text" value="${esc(el.text)}" ${dis}></label>
        <div class="grid2"><label class="f">Font<select id="t-font" ${dis}>${Object.entries(Art.FONTS).map(([k, f]) => `<option value="${k}" ${k === el.font ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
          <label class="f">Curve<select id="t-arcp" ${dis}><option value="0" ${!el.arc ? 'selected' : ''}>Straight</option><option value="up" ${el.arc > 0 ? 'selected' : ''}>Arch up</option><option value="down" ${el.arc < 0 ? 'selected' : ''}>Smile</option></select></label></div>
        ${el.arc ? `<label class="f">Curve amount<input type="range" id="t-arc" min="8" max="140" value="${Math.abs(el.arc)}" ${dis}></label>` : ''}
        <div class="grid2"><label class="f">Fill<input type="color" id="t-fill" value="${el.fill}" ${dis}></label>
          <label class="f">Outline<div class="field-row"><input type="color" id="t-out" value="${el.outline && el.outline !== 'none' ? el.outline : '#000000'}" ${dis}><button type="button" class="na ${!el.outline || el.outline === 'none' ? 'on' : ''}" id="t-noout" ${dis}>None</button></div></label></div>` : ''}
      <div><p class="eyebrow" style="margin-bottom:6px">Decoration (goes on the ticket)</p>
      <div class="grid2"><label class="f">Method<select id="d-method" ${dis}>${Object.entries(S.METHODS).map(([k, mm]) => `<option value="${k}" ${k === el.method ? 'selected' : ''}>${mm.label}</option>`).join('')}</select></label>
        <label class="f">Type<select id="d-type" ${dis}>${M.types.map(t => `<option ${t === el.printType ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div></div>
      <div class="grid2"><label class="f">Colors in design<input type="number" id="d-count" min="1" max="12" value="${esc(el.colorCount)}" placeholder="e.g. 3" ${dis}></label>
        <label class="f">Underbase<select id="d-under" ${dis}><option value="">Choose</option>${['Yes', 'No', 'N/A'].map(o => `<option ${o === el.underbase ? 'selected' : ''}>${o}</option>`).join('')}</select></label></div>
      <label class="f">Ink / thread colors<input id="d-colors" value="${esc(el.colors)}" placeholder="PMS 186 C, White" ${dis}></label>
      ${el.method === 'embroidery' ? `<p class="small muted">Estimated ${S.stitches(el).toLocaleString()} stitches. Digitizing fee applies to new logos.</p>` : ''}
      ${el.method === 'screen' && S.isDark(item.color) && el.underbase !== 'Yes' ? '<p class="warnline">Dark garment: screen prints usually need a white underbase so colors stay bright.</p>' : ''}
    </div></section>`;
  }
  function updateReadout() {
    const el = selEl(); if (!el || !$('#ro-w')) return;
    const b = S.elBox(el); const z = S.zone(item.garment, el.zone);
    $('#ro-w').textContent = S.round(b.w, 2) + '"'; $('#ro-h').textContent = S.round(b.h, 2) + '"';
    let dx = el.x - z.x; if (el.surface === 'crown') { const C = MockupViewer.HAT_C; while (dx > C / 2) dx -= C; while (dx < -C / 2) dx += C; }
    const dy = el.y - z.y;
    const side = el.surface === 'back' ? 'right' : 'right';
    $('#ro-pos').textContent = Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05 ? `Centered on the ${z.label.toLowerCase()} area.`
      : `${Math.abs(dx) >= 0.05 ? S.round(Math.abs(dx), 2) + '" ' + (dx > 0 ? side : 'left') : ''}${Math.abs(dx) >= 0.05 && Math.abs(dy) >= 0.05 ? ', ' : ''}${Math.abs(dy) >= 0.05 ? S.round(Math.abs(dy), 2) + '" ' + (dy > 0 ? 'higher' : 'lower') : ''} than the standard ${z.label.toLowerCase()} spot (as you look at it).`;
    const over = b.w > z.max[0] + 0.01 || b.h > z.max[1] + 0.01;
    $('#ro-warn').innerHTML = over ? `<p class="warnline">Larger than the ${z.max[0]}" × ${z.max[1]}" max for ${z.label.toLowerCase()}. Confirm the shop can run it.</p>` : '';
  }
  function onRightClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    const el = selEl();
    if (t.dataset.l) { sel = t.dataset.l; viewer.setView(viewFor(selEl())); renderRight(); return; }
    if (t.id === 'add-text') {
      const dark = S.isDark(item.color);
      addElement({ type: 'text', text: 'ALL STARS', font: 'collegiate', size: 1.2, arc: 0, fill: dark ? '#ffffff' : '#141821', outline: 'none', outlineW: 0.06, w: 0 });
      return;
    }
    if (!el || locked) return;
    if (t.dataset.z) {
      const z = S.zone(item.garment, t.dataset.z);
      Object.assign(el, { zone: z.id, surface: z.surface, x: z.x, y: z.y });
      const b = S.elBox(el); if (b.w > z.max[0]) scaleEl(el, z.max[0] / b.w);
      const b2 = S.elBox(el); if (b2.h > z.max[1]) scaleEl(el, z.max[1] / b2.h);
      viewer.setView(viewFor(el)); touch(true); return;
    }
    if (t.dataset.a === 'center') { const z = S.zone(item.garment, el.zone); el.x = z.x; el.y = z.y; touch(); return; }
    if (t.dataset.nudge) { const d = { '←': [-0.25, 0], '→': [0.25, 0], '↑': [0, 0.25], '↓': [0, -0.25] }[t.dataset.nudge]; el.x = S.round(el.x + d[0]); el.y = S.round(el.y + d[1]); touch(); return; }
    if (t.dataset.a === 'del') { item.elements = item.elements.filter(x => x !== el); S.log(job, 'Removed print location', S.zone(item.garment, el.zone).label); sel = item.elements[0] ? item.elements[0].id : null; touch(true); return; }
    if (t.dataset.a === 'dup') {
      const used = new Set(item.elements.map(x => x.zone)); const z = S.ZONES[item.garment].find(q => !used.has(q.id));
      if (!z) { toast('Every print area on this garment already has art.'); return; }
      const c = JSON.parse(JSON.stringify(el)); Object.assign(c, { id: S.uid('e'), zone: z.id, surface: z.surface, x: z.x, y: z.y, placement: '' });
      const b = S.elBox(c); if (b.w > z.max[0]) scaleEl(c, z.max[0] / b.w);
      item.elements.push(c); sel = c.id; viewer.setView(viewFor(c)); touch(true); return;
    }
    if (t.id === 't-noout') { el.outline = el.outline && el.outline !== 'none' ? 'none' : '#000000'; touch(true); }
  }
  function onRightInput(e) {
    const el = selEl(); if (!el || locked) return;
    const t = e.target; const id = t.id;
    const setW = (w) => { const b = S.elBox(el); if (!w || w <= 0) return; scaleEl(el, w / b.w); };
    if (id === 'w-range') { setW(parseFloat(t.value)); $('#w-num').value = S.round(S.elBox(el).w, 2); touch(); }
    else if (id === 'w-num' && e.type === 'change') { setW(parseFloat(t.value)); touch(true); }
    else if (id === 'rot') { el.rot = +t.value; t.nextElementSibling.textContent = el.rot + '°'; touch(); }
    else if (id === 't-text') { el.text = t.value || ' '; touch(); }
    else if (id === 't-font') { el.font = t.value; touch(); }
    else if (id === 't-arcp' && e.type === 'change') { el.arc = t.value === '0' ? 0 : (t.value === 'up' ? 1 : -1) * (Math.abs(el.arc) || 40); touch(true); }
    else if (id === 't-arc') { el.arc = (el.arc < 0 ? -1 : 1) * +t.value; touch(); }
    else if (id === 't-fill') { el.fill = t.value; touch(); }
    else if (id === 't-out') { el.outline = t.value; touch(); }
    else if (id === 'd-method' && e.type === 'change') { el.method = t.value; el.printType = S.METHODS[t.value].types[0]; if (t.value !== 'screen' && !el.underbase) el.underbase = 'N/A'; touch(true); }
    else if (id === 'd-type' && e.type === 'change') { el.printType = t.value; touch(); }
    else if (id === 'd-count') { el.colorCount = t.value; touch(); }
    else if (id === 'd-under' && e.type === 'change') { el.underbase = t.value; touch(true); }
    else if (id === 'd-colors') { el.colors = t.value; touch(); }
  }
  document.addEventListener('keydown', (e) => {
    if (locked || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const el = selEl(); if (!el) return;
    const d = { ArrowLeft: [-0.125, 0], ArrowRight: [0.125, 0], ArrowUp: [0, 0.125], ArrowDown: [0, -0.125] }[e.key];
    if (d) { e.preventDefault(); el.x = S.round(el.x + d[0], 3); el.y = S.round(el.y + d[1], 3); touch(); }
  });

  function hint() {
    $('#hint').innerHTML = `<span class="chip">${locked ? 'View only' : 'Drag art to move · drag empty space to turn'}</span>`;
  }

  async function saveSnaps() {
    await viewer.ready();
    item.snaps = viewer.snapshots(); item.snapsStale = false; item.snapsV = MockupViewer.SNAP_V;
  }
  const save = $('#save');
  if (save) save.onclick = async () => {
    save.disabled = true; save.textContent = 'Rendering mockups…';
    await saveSnaps();
    S.log(job, 'Mockup saved', `${S.CATALOG[item.garment].label}: ${item.elements.map(e => S.zone(item.garment, e.zone).label).join(', ') || 'no prints'}`);
    S.putJob(job);
    save.disabled = false; save.textContent = `Save mockup to ${job.id}`;
    const d = dialog(`<h3>Mockup saved to ${job.id}</h3><div class="snaps">${['front', 'back', 'three'].map(v => `<img src="${item.snaps[v]}" alt="">`).join('')}</div><p class="muted small">The work order and print tickets now show these exact sizes and placements.</p><div class="modal-actions"><button class="btn" data-x>Keep designing</button><a class="btn primary" href="job.html#${job.id}">Open job ticket</a></div>`);
    d.box.querySelector('[data-x]').onclick = d.close;
  };
  const start = $('#start-order');
  if (start) start.onclick = async () => {
    start.disabled = true; start.textContent = 'Rendering…';
    await saveSnaps();
    S.log(job, 'Started from a quick mockup');
    S.putJob(job);
    location.href = 'order.html#' + job.id;
  };

  function load() {
    item = job.items[idx];
    viewer.setItem(item); viewer.selected = sel; viewer.ready();
    renderLeft(); renderRight(); hint();
  }
  load();
})();
