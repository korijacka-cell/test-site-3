(async function () {
  'use strict';
  const S = Store, { $, $$, esc, shell, toast, confirmBox, methodChip, stagePill, hashId, remember, ago } = UI;
  await S.ready();
  shell('order');
  const app = $('#app');
  let job = S.job(hashId());
  let isNew = false;
  if (!job) { job = S.newJob(); isNew = true; }
  else remember('job', job.id);
  const si = S.stageIndex(job.stage);
  const lockedProof = job.stage === 'proof';
  const lockedHard = si >= S.stageIndex('approved');
  const locked = lockedProof || lockedHard;
  let saveT = null, savedAt = null;

  const PLACE = {
    lc: '3" below collar seam, centered over left chest', rc: '3" below collar seam, centered over right chest', ff: '3" below collar, centered',
    fb: '4" below back collar seam, centered', yk: '1" below back collar seam, centered', ls: 'Centered on left sleeve, 1.5" above hem', rs: 'Centered on right sleeve, 1.5" above hem',
    ll: '2" above hem, centered on left leg', rl: '2" above hem, centered on right leg', lh: '2" below waistband on left hip', bl: '2" above hem, centered on back left leg', bw: 'Centered 1" below back waistband',
    fc: 'Centered on front panels, 0.75" above brim', ba: 'Arched above the back opening, 0.5" above strap'
  };
  const SOURCES = ['Walk-in', 'Phone', 'Email', 'Website quote', 'Repeat customer'];
  const CONTACT = ['Text', 'Email', 'Text + email', 'In person'];
  const TERMS = ['50% deposit, balance at pickup', 'Paid in full', 'Net 15', 'Net 30'];

  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const set = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; };

  function fld(path, label, o = {}) {
    const v = get(job, path) ?? '';
    const isNA = v === 'N/A';
    const ph = esc(o.placeholder || '');
    let ctl;
    if (o.options) ctl = `<select data-p="${path}" id="f-${path}" ${isNA ? 'disabled' : ''}><option value="">${isNA ? 'Not applicable' : 'Choose'}</option>${o.options.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`;
    else if (o.type === 'textarea') ctl = `<textarea data-p="${path}" id="f-${path}" rows="2" placeholder="${ph}" ${isNA ? 'disabled' : ''}>${isNA ? '' : esc(v)}</textarea>`;
    else ctl = `<input data-p="${path}" id="f-${path}" type="${o.type || 'text'}" value="${isNA ? '' : esc(v)}" placeholder="${isNA ? 'Not applicable' : ph}" ${o.type === 'number' ? 'inputmode="numeric" min="0"' : ''} ${isNA ? 'disabled' : ''} ${o.attrs || ''}>`;
    return `<label class="f" data-k="${path}" ${o.style ? `style="${o.style}"` : ''}><span class="${o.optional ? '' : 'req'}">${label}</span><div class="field-row">${ctl}${o.na ? `<button type="button" class="na ${isNA ? 'on' : ''}" data-na="${path}">N/A</button>` : ''}${o.after || ''}</div></label>`;
  }

  function itemCard(it, i) {
    const c = S.CATALOG[it.garment];
    const p = `items.${i}.`;
    return `<div class="item-card" id="item-${i}">
      <div class="ih"><span class="thumbs">${UI.thumb(it)}</span>
        <div style="min-width:0"><p class="eyebrow">Item ${i + 1} · ${S.qty(it)} pieces · ${S.money(S.unitPrice(it))} each</p>
          <div class="field-row" style="margin-top:6px;max-width:260px"><select data-act="garment" data-i="${i}" aria-label="Garment type">${Object.entries(S.CATALOG).map(([k, g]) => `<option value="${k}" ${k === it.garment ? 'selected' : ''}>${g.label}</option>`).join('')}</select></div></div>
        <div class="actions"><a class="btn sm" href="studio.html#${job.id}-i${i + 1}" data-studio>Design in 3D</a>${job.items.length > 1 ? `<button class="btn sm danger" type="button" data-act="del-item" data-i="${i}">Remove</button>` : ''}</div>
      </div>
      <div class="panel-b" style="display:grid;grid-template-columns:minmax(0,1fr);gap:14px">
        <div class="grid3">
          ${fld(p + 'style', 'Brand / style #', { options: c.styles })}
          ${fld(p + 'colorName', 'Garment color', { placeholder: 'e.g. Black', attrs: `list="colorlist"`, after: `<input type="color" data-color="${i}" value="${it.color}" aria-label="Garment color swatch">` })}
          ${fld(p + 'fabric', 'Fabric content', { options: S.FABRICS })}
        </div>
        <div data-k="${p}qty"><p class="req" style="font-size:12.5px;font-weight:600;color:var(--ink-2);margin-bottom:6px">Sizes · enter 0 for sizes not ordered</p>
          <div class="sizes">${c.sizes.map(s => `<label class="sz" data-k="${p}sizes.${s}"><span>${s}${c.upcharge[s] ? ` +$${c.upcharge[s]}` : ''}</span><input data-p="${p}sizes.${s}" id="f-${p}sizes.${s}" type="number" min="0" inputmode="numeric" value="${esc(it.sizes[s])}" aria-label="Size ${s} quantity"></label>`).join('')}<div class="sz total"><span>Total</span><b data-qty="${i}">${S.qty(it)}</b></div></div></div>
        <div class="grid3">${fld(p + 'price', 'Unit price override', { type: 'number', optional: true, placeholder: `Auto: ${S.money(S.unitPrice(Object.assign({}, it, { price: '' })))}`, attrs: 'step="0.01"' })}</div>
        <div data-k="${p}elements" style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px">
          <div class="loc-h"><h3>Print locations</h3><div class="actions"><button class="btn sm" type="button" data-act="add-art" data-i="${i}">Upload art</button><button class="btn sm" type="button" data-act="add-text" data-i="${i}">Add text</button></div></div>
          ${it.elements.length ? it.elements.map((el, k) => locBlock(it, i, el, k)).join('') : '<div class="empty">No print locations yet. Upload the customer\'s logo or add text.</div>'}
        </div>
      </div></div>`;
  }
  function locBlock(it, i, el, k) {
    const q = `items.${i}.elements.${k}.`;
    const b = S.elBox(el); const z = S.zone(it.garment, el.zone);
    const M = S.METHODS[el.method] || S.METHODS.screen;
    const art = el.type === 'text' ? `<span class="mono small">“${esc(el.text)}”</span>` : (S.asset(el.assetId) ? `<img src="${S.asset(el.assetId).src}" alt="" style="width:44px;height:44px;object-fit:contain;background:repeating-conic-gradient(var(--line-2) 0 25%, var(--surface) 0 50%) 0 0/10px 10px;border-radius:6px">` : '');
    return `<div class="loc" id="loc-${i}-${k}">
      <div class="loc-h"><div class="actions">${art}<select data-act="zone" data-i="${i}" data-k="${k}" aria-label="Print location" style="width:auto;font-weight:650">${S.ZONES[it.garment].map(zz => `<option value="${zz.id}" ${zz.id === el.zone ? 'selected' : ''}>${zz.label}</option>`).join('')}</select>${methodChip(el.method)}</div>
        <button class="btn sm ghost danger" type="button" data-act="del-loc" data-i="${i}" data-k="${k}">Remove</button></div>
      <div class="grid4">
        ${fld(q + 'method', 'Method', { options: Object.entries(S.METHODS).map(([k, mm]) => [k, mm.label]) })}
        ${fld(q + 'printType', el.method === 'embroidery' ? 'Stitch type' : 'Print type', { options: M.types })}
        ${fld(q + 'colorCount', 'No. of colors', { type: 'number', placeholder: 'e.g. 3' })}
        ${fld(q + 'underbase', 'White underbase', { options: ['Yes', 'No'], na: true })}
      </div>
      <div class="grid2">
        ${fld(q + 'colors', el.method === 'embroidery' ? 'Thread colors' : 'Ink colors (PMS)', { placeholder: 'PMS 186 C, White' })}
        <label class="f"><span>Print size (inches)</span><div class="field-row"><input type="number" step="0.05" min="0.3" data-w="${i}.${k}" value="${S.round(b.w, 2)}" aria-label="Print width in inches" style="max-width:110px"><span class="mono small" style="align-self:center;white-space:nowrap" data-h="${i}.${k}">W × ${S.round(b.h, 2)}" H</span>${b.w > z.max[0] + 0.01 || b.h > z.max[1] + 0.01 ? `<span class="chip warn" style="align-self:center">Over ${z.max[0]}×${z.max[1]}" max</span>` : ''}</div></label>
      </div>
      <div class="grid2">
        ${fld(q + 'placement', 'Placement measurement', { placeholder: PLACE[el.zone] || 'Distance from collar / hem', after: `<button type="button" class="na" data-place="${q}placement" data-z="${el.zone}">Standard</button>` })}
        ${fld(q + 'notes', 'Notes for the press', { na: true, placeholder: 'Mesh count, pantone match, etc.' })}
      </div>
    </div>`;
  }

  function render() {
    const scroll = window.scrollY;
    const v = S.validate(job);
    const org = job.customer.org && job.customer.org !== 'N/A' ? job.customer.org : '';
    app.innerHTML = `
      <div class="page-h"><div style="min-width:0"><p class="eyebrow mono">Work order · ${job.id}${isNew ? ' · not saved yet' : ''}</p>
        <h1>${esc(org || job.customer.name || 'New work order')}</h1>
        <p class="muted">Every box is required. Type N/A or 0 when something doesn't apply. Art can't start until this reaches 100%.</p></div>
        <div class="actions">${stagePill(job.stage)}${isNew ? '' : `<a class="btn" href="job.html#${job.id}">Open job ticket</a>`}</div></div>
      ${lockedProof ? `<div class="callout warn" style="margin-bottom:14px"><span><b>The proof is out with the customer.</b> Pull it back to Art on the job ticket before changing the order.</span></div>` : ''}
      ${lockedHard ? `<div class="callout good" style="margin-bottom:14px"><span><b>Approved by ${esc(job.approval ? job.approval.by : 'customer')}.</b> This order is locked so production works from exactly what was signed off. Use Request revision on the <a href="job.html#${job.id}">job ticket</a> to change it.</span></div>` : ''}
      <datalist id="colorlist">${S.COLORS.map(([n]) => `<option value="${n}">`).join('')}</datalist>
      <div class="order-layout">
        <fieldset id="form" style="border:0;padding:0;margin:0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:16px" ${locked ? 'disabled' : ''}>
          <section class="panel"><div class="panel-h"><h2>Customer</h2></div><div class="panel-b grid3">
            ${fld('customer.name', 'Customer name', { placeholder: 'First and last name' })}
            ${fld('customer.org', 'Business / team', { na: true, placeholder: 'Company, school or team' })}
            ${fld('customer.phone', 'Phone', { type: 'tel', placeholder: '(210) 555-0100' })}
            ${fld('customer.email', 'Email', { type: 'email', na: true, placeholder: 'name@example.com' })}
            ${fld('customer.source', 'Order came in by', { options: SOURCES })}
            ${fld('customer.contactPref', 'Send proof by', { options: CONTACT })}
          </div></section>
          <section class="panel"><div class="panel-h"><h2>Order</h2></div><div class="panel-b" style="display:grid;grid-template-columns:minmax(0,1fr);gap:12px"><div class="grid3">
            ${fld('order.due', 'Due date', { type: 'date' })}
            ${fld('order.rush', 'Rush order', { options: ['No', 'Yes'] })}
            ${fld('order.fulfillment', 'Pickup / delivery', { options: ['Pickup', 'Local delivery', 'Ship'] })}
            ${fld('order.terms', 'Payment terms', { options: TERMS })}
            ${fld('order.deposit', 'Deposit', { options: ['Received', 'Not yet', 'Waived'] })}
            ${fld('order.po', 'PO number', { na: true })}
            ${fld('order.approver', 'Who approves the proof', { placeholder: 'Name', after: '<button type="button" class="na" data-same>Same as customer</button>' })}
          </div>${fld('order.notes', 'Order notes', { type: 'textarea', na: true, placeholder: 'Anything the art department or press should know' })}</div></section>
          <section class="sec"><div class="loc-h"><h2>Items</h2><div class="actions">${Object.entries(S.CATALOG).map(([k, g]) => `<button type="button" class="btn sm" data-act="add-item" data-g="${k}">+ ${g.label}</button>`).join('')}</div></div>
            ${job.items.map(itemCard).join('')}</section>
          <section class="panel"><div class="panel-h"><h2>Confirmed with customer</h2><span class="small muted">Read each one back before they leave or hang up</span></div><div class="panel-b checks">
            ${S.CHECKS.map(c => `<label data-k="check.${c.id}"><input type="checkbox" data-check="${c.id}" ${job.checklist[c.id] ? 'checked' : ''}> ${esc(c.label)}</label>`).join('')}
          </div></section>
        </fieldset>
        <aside class="sticky-side" id="side"></aside>
      </div>`;
    side(); marks(); window.scrollTo(0, scroll);
  }
  function side() {
    const v = S.validate(job), t = S.totals(job);
    $('#side').innerHTML = `
      <section class="panel"><div class="panel-b" style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><h3>Required fields</h3><span class="mono small"><b>${v.done}</b> / ${v.total}</span></div>
        <div class="meter ${v.pct === 100 ? 'full' : ''}"><i style="width:${v.pct}%"></i></div>
        ${v.miss.length ? `<div class="missing-list">${v.miss.slice(0, 40).map(m => `<button type="button" data-go="${esc(m.key)}">${esc(m.section)}: ${esc(m.label)}</button>`).join('')}</div>` : '<p class="small" style="color:var(--good);font-weight:600">Everything is filled in. Ready for Art.</p>'}
        ${job.stage === 'intake' ? `<button class="btn primary" id="to-art" ${v.miss.length ? 'disabled' : ''}>Send to Art</button>` : ''}
        <button class="btn" id="save-draft" ${locked ? 'disabled' : ''}>${isNew ? 'Save draft' : 'Save now'}</button>
        <p class="small muted" id="saved-note">${savedAt ? 'Saved ' + ago(savedAt) : isNew ? 'Not saved yet' : 'Changes save automatically'}</p>
      </div></section>
      <section class="panel"><div class="panel-h"><h3>Quote</h3><span class="small muted">${t.pieces} pcs</span></div><div class="panel-b"><div class="totals">
        ${t.lines.map(l => `<div><span>${l.qty} × ${esc(S.CATALOG[l.item.garment].label)} @ ${S.money(l.unit)}${l.upTotal ? ` + ${S.money(l.upTotal)} size upcharge` : ''}</span><span>${S.money(l.amount)}</span></div>`).join('')}
        ${t.setups.map(s => `<div class="small muted"><span>${esc(s.label)}</span><span>${S.money(s.amount)}</span></div>`).join('')}
        ${t.discount ? `<div><span>Quantity break ${Math.round(t.brk * 100)}%</span><span>−${S.money(t.discount)}</span></div>` : ''}
        <div class="small muted"><span>Sales tax 8.25%</span><span>${S.money(t.tax)}</span></div>
        <div class="grand"><span>Total</span><span>${S.money(t.total)}</span></div>
        <div class="small"><span>Deposit (50%)</span><span>${S.money(t.deposit)}</span></div>
      </div><p class="small muted" style="margin-top:10px">Sample pricing for the demo. Bud's real price sheet plugs in here.</p></div></section>`;
    const ta = $('#to-art'); if (ta) ta.onclick = () => { persist(); S.move(job, 'art', 'All required fields complete'); location.href = 'job.html#' + job.id; };
    $('#save-draft').onclick = () => { persist(); toast(`Saved ${job.id}`); side(); };
    $('#side').querySelector('.missing-list') && ($('#side').querySelector('.missing-list').onclick = (e) => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const k = b.dataset.go; const el = document.querySelector(`[data-k="${CSS.escape(k)}"]`);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); const inp = el.querySelector('input:not([disabled]),select,textarea'); if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 350); }
    });
  }
  function marks() {
    const v = S.validate(job); const miss = new Set(v.miss.map(m => m.key));
    $$('[data-k]', app).forEach(n => n.classList.toggle('miss', miss.has(n.dataset.k)));
  }
  function persist() {
    if (locked) return;
    if (isNew) { isNew = false; try { history.replaceState(null, '', '#' + job.id); } catch (e) {} remember('job', job.id); }
    S.putJob(job); savedAt = Date.now();
    const n = $('#saved-note'); if (n) n.textContent = 'Saved just now';
  }
  function changed(full) {
    clearTimeout(saveT); saveT = setTimeout(persist, 500);
    if (full) render(); else { side(); marks(); }
  }

  app.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.p && t.tagName !== 'SELECT') {
      let v = t.value;
      if (/\.sizes\./.test(t.dataset.p)) v = v === '' ? '' : Math.max(0, parseInt(v, 10) || 0);
      set(job, t.dataset.p, v);
      const m = /^items\.(\d+)\.sizes/.exec(t.dataset.p);
      if (m) { const q = $(`[data-qty="${m[1]}"]`); if (q) q.textContent = S.qty(job.items[+m[1]]); }
      changed(false);
    }
    if (t.dataset.color !== undefined) { const it = job.items[+t.dataset.color]; it.color = t.value; it.snapsStale = true; changed(false); }
    if (t.dataset.w) {
      const [i, k] = t.dataset.w.split('.').map(Number); const el = job.items[i].elements[k];
      const w = parseFloat(t.value); if (!w || w <= 0) return;
      const b = S.elBox(el); if (el.type === 'text') el.size = S.round(el.size * w / b.w, 3); else el.w = S.round(w, 2);
      job.items[i].snapsStale = true;
      const h = $(`[data-h="${i}.${k}"]`); if (h) h.textContent = `W × ${S.round(S.elBox(el).h, 2)}" H`;
      changed(false);
    }
  });
  app.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.tagName === 'SELECT' && t.dataset.p) {
      set(job, t.dataset.p, t.value);
      const m = /^items\.(\d+)\.elements\.(\d+)\.method$/.exec(t.dataset.p);
      if (m) { const el = job.items[+m[1]].elements[+m[2]]; el.printType = ''; if (t.value !== 'screen' && !el.underbase) el.underbase = 'N/A'; job.items[+m[1]].snapsStale = true; changed(true); return; }
      if (/printType$/.test(t.dataset.p)) job.items[+t.dataset.p.split('.')[1]].snapsStale = true;
      changed(false); return;
    }
    if (t.dataset.p && /colorName$/.test(t.dataset.p)) {
      const hit = S.COLORS.find(([n]) => n.toLowerCase() === t.value.trim().toLowerCase());
      if (hit) { const i = +t.dataset.p.split('.')[1]; job.items[i].color = hit[1]; job.items[i].snapsStale = true; const sw = $(`[data-color="${i}"]`); if (sw) sw.value = hit[1]; }
    }
    if (t.dataset.check) { job.checklist[t.dataset.check] = t.checked; changed(false); }
    if (t.dataset.act === 'garment') {
      const i = +t.dataset.i; const it = job.items[i]; const g = t.value;
      if (it.elements.length && !(await confirmBox(`Change item ${i + 1} to ${S.CATALOG[g].label}?`, 'Print locations move to the closest matching areas.', 'Change'))) { t.value = it.garment; return; }
      it.garment = g; it.style = ''; it.snaps = null;
      const sizes = {}; S.CATALOG[g].sizes.forEach(s => sizes[s] = it.sizes[s] ?? ''); it.sizes = sizes;
      it.elements.forEach(el => { const z = S.zone(g, el.zone) || S.ZONES[g][0]; Object.assign(el, { zone: z.id, surface: z.surface, x: z.x, y: z.y }); });
      changed(true);
    }
    if (t.dataset.act === 'zone') {
      const it = job.items[+t.dataset.i]; const el = it.elements[+t.dataset.k]; const z = S.zone(it.garment, t.value);
      Object.assign(el, { zone: z.id, surface: z.surface, x: z.x, y: z.y, placement: '' }); it.snapsStale = true; changed(true);
    }
  });
  app.addEventListener('click', async (e) => {
    const t = e.target.closest('button,a'); if (!t || locked) return;
    if (t.dataset.na) {
      const cur = get(job, t.dataset.na); set(job, t.dataset.na, cur === 'N/A' ? '' : 'N/A');
      const inp = document.getElementById('f-' + t.dataset.na);
      if (inp) { const on = cur !== 'N/A'; inp.disabled = on; inp.value = ''; if (inp.tagName !== 'SELECT') inp.placeholder = on ? 'Not applicable' : ''; else inp.options[0].textContent = on ? 'Not applicable' : 'Choose'; }
      t.classList.toggle('on', cur !== 'N/A'); changed(false); return;
    }
    if (t.dataset.same !== undefined) { job.order.approver = job.customer.name; const i = document.getElementById('f-order.approver'); if (i) i.value = job.customer.name; changed(false); return; }
    if (t.dataset.place) { set(job, t.dataset.place, PLACE[t.dataset.z] || ''); const i = document.getElementById('f-' + t.dataset.place); if (i) i.value = PLACE[t.dataset.z] || ''; changed(false); return; }
    if (t.dataset.studio !== undefined) { persist(); return; }
    const act = t.dataset.act; if (!act) return;
    const i = +t.dataset.i;
    if (act === 'add-item') { job.items.push(S.blankItem(t.dataset.g)); changed(true); setTimeout(() => $(`#item-${job.items.length - 1}`).scrollIntoView({ behavior: 'smooth' }), 50); }
    if (act === 'del-item') { if (await confirmBox(`Remove item ${i + 1}?`, 'Its sizes and print locations are removed from this order.', 'Remove item')) { job.items.splice(i, 1); changed(true); } }
    if (act === 'del-loc') { const it = job.items[i]; it.elements.splice(+t.dataset.k, 1); it.snapsStale = true; changed(true); }
    if (act === 'add-art' || act === 'add-text') {
      const it = job.items[i];
      let base;
      if (act === 'add-art') { const f = await ArtFlow.pickFile(); if (!f) return; const id = await ArtFlow.fromFile(f); if (!id) return; base = { type: 'image', assetId: id }; }
      else base = { type: 'text', text: 'TEAM NAME', font: 'block', size: it.garment === 'hat' ? 0.42 : 1.1, arc: 0, fill: S.isDark(it.color) ? '#ffffff' : '#141821', outline: 'none', outlineW: 0.06 };
      const used = new Set(it.elements.map(x => x.zone)); const z = S.ZONES[it.garment].find(q => !used.has(q.id)) || S.ZONES[it.garment][0];
      const el = Object.assign({ id: S.uid('e'), zone: z.id, surface: z.surface, x: z.x, y: z.y, w: z.w, rot: 0, method: '', printType: '', colorCount: '', colors: '', underbase: '', placement: '', notes: '' }, base);
      if (el.type === 'image') { const a = S.asset(el.assetId); if (el.w * a.h / a.w > z.max[1]) el.w = S.round(z.max[1] * a.w / a.h, 2); }
      it.elements.push(el); it.snapsStale = true; S.log(job, 'Added print location', z.label);
      changed(true); toast(`Added ${z.label.toLowerCase()}. Fill in the method and colors.`);
    }
  });
  render();
  if (isNew) setTimeout(() => { const n = document.getElementById('f-customer.name'); if (n) n.focus(); }, 50);
})();
