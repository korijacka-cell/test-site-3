(async function () {
  'use strict';
  const S = Store, { $, $$, esc, shell, toast, dialog, confirmBox, fmtDate, fmtTime, ago, dueChip, methodChip, stagePill, thumb, hashId, remember, recall, copy } = UI;
  await S.ready();
  shell('board');
  const app = $('#app');
  let job = S.job(hashId() || recall('job'));
  window.addEventListener('hashchange', () => location.reload());

  if (!job) {
    app.innerHTML = `<div class="page-h"><div><p class="eyebrow">Job tickets</p><h1>Pick a job</h1></div></div>
      <div class="panel"><div class="panel-b" style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px">${S.jobs().map(j => `<a class="jcard" href="job.html#${j.id}"><span class="thumbs">${thumb(j.items[0])}</span><span><span class="id">${j.id}</span><span class="name" style="display:block">${esc(j.customer.org || j.customer.name)}</span>${stagePill(j.stage)}</span></a>`).join('')}</div></div>`;
    return;
  }
  remember('job', job.id);
  document.title = `${job.id} · Stitchboard`;
  let idx = 0;

  const OWNER = { intake: 'Front desk', art: 'Art dept', proof: 'Customer', approved: 'Front desk', production: 'Shop floor', qc: 'Front desk', ready: 'Front desk', done: null };
  const mayAct = () => {
    const r = S.role(), o = OWNER[job.stage];
    if (r === 'Owner' || !o) return true;
    if (o === 'Shop floor') return S.depts(job).some(d => S.DEPTS.find(x => x.id === d).label === r);
    return r === o;
  };

  app.innerHTML = `
    <div id="jh"></div>
    <div class="job-layout">
      <div style="display:grid;grid-template-columns:minmax(0,1fr);gap:16px;min-width:0">
        <section class="panel">
          <div class="panel-h"><div class="tabs" id="tabs"></div><div class="actions" id="item-actions"></div></div>
          <div class="panel-b" style="display:grid;grid-template-columns:minmax(0,1fr);gap:16px">
            <div class="item-view">
              <div style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0">
                <div class="stage3d" id="stage">
                  <span class="badge" id="badge"></span><span class="lockbadge" id="lockbadge"></span>
                  <div class="views" id="views">${['front', 'back', 'three', 'left', 'right'].map(v => `<button type="button" data-v="${v}">${{ front: 'Front', back: 'Back', three: '3/4', left: 'Left', right: 'Right' }[v]}</button>`).join('')}<button type="button" data-spin>Spin</button></div>
                </div>
                <div class="snaps" id="snaps"></div>
              </div>
              <div id="spec" style="min-width:0"></div>
            </div>
            <div id="locs"></div>
            <div id="artm"></div>
          </div>
        </section>
      </div>
      <aside class="side" id="side"></aside>
    </div>`;

  const viewer = new MockupViewer($('#stage'), { interactive: false, startView: 'three' });
  $('#views').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.spin !== undefined) { const on = !viewer.controls.autoRotate; viewer.spin(on); b.classList.toggle('on', on); return; }
    viewer.setView(b.dataset.v); $$('#views button').forEach(x => x.classList.toggle('on', x === b));
  });

  async function ensureSnaps(force) {
    const need = job.items.map((it, i) => i).filter(i => force || MockupViewer.needsSnaps(job.items[i]));
    if (!need.length) return;
    for (const i of need) {
      viewer.setItem(job.items[i]); await viewer.ready();
      job.items[i].snaps = viewer.snapshots(); job.items[i].snapsStale = false; job.items[i].snapsV = MockupViewer.SNAP_V;
    }
    S.putJob(job);
    viewer.setItem(job.items[idx]); await viewer.ready();
  }

  function header() {
    const t = S.totals(job), v = S.validate(job);
    const si = S.stageIndex(job.stage);
    const org = job.customer.org && job.customer.org !== 'N/A' ? job.customer.org : '';
    $('#jh').innerHTML = `
      <div class="page-h">
        <div style="min-width:0"><p class="eyebrow mono">${job.id} · work order v${job.version}</p>
          <h1>${esc(org || job.customer.name || 'New customer')}</h1>
          <p class="muted">${esc(job.customer.name)}${org ? '' : ''} · ${t.pieces} pieces · ${S.money(t.total)} · created ${ago(job.created)}</p>
          <div class="actions" style="margin-top:10px">${stagePill(job.stage)}${dueChip(job)}${job.order.rush === 'Yes' ? '<span class="chip bad">Rush</span>' : ''}${job.approval && job.approval.status === 'approved' ? `<span class="chip good">Approved by ${esc(job.approval.by)}</span>` : ''}</div>
        </div>
        <div class="actions" id="acts">${actions(v)}</div>
      </div>
      <div class="panel" style="margin-bottom:16px"><div class="stepper">${S.STAGES.map((s, i) => `<div class="step ${i < si ? 'done' : i === si ? 'now' : ''}"><b>${s.label}</b>${s.owner}</div>`).join('')}</div></div>
      ${ownerNote()}`;
    $('#acts').onclick = onAct;
    const sw = $('#switch-role'); if (sw) sw.onclick = () => { S.setRole(sw.dataset.r); $('#role-select').value = sw.dataset.r; renderAll(); toast(`Now viewing as ${sw.dataset.r}`); };
  }
  function ownerNote() {
    if (mayAct()) return '';
    const o = OWNER[job.stage];
    if (o === 'Customer') return `<div class="callout info" style="margin-bottom:16px"><span>This proof is with the customer. They approve it from their own link.</span><div class="actions"><a class="btn sm" href="proof.html#${job.id}">Open the customer's view</a></div></div>`;
    const target = o === 'Shop floor' ? S.DEPTS.find(d => d.id === S.depts(job)[0]).label : o;
    return `<div class="callout info" style="margin-bottom:16px"><span>This step belongs to <b>${esc(o === 'Shop floor' ? 'the shop floor' : o)}</b>. You can read the whole ticket; their buttons appear when you view as them.</span><div class="actions"><button class="btn sm" id="switch-role" data-r="${esc(target)}">View as ${esc(target)}</button></div></div>`;
  }
  function actions(v) {
    const can = mayAct(); const b = [];
    const P = (act, label, cls = 'primary') => b.push(`<button class="btn ${cls}" data-act="${act}">${label}</button>`);
    switch (job.stage) {
      case 'intake':
        b.push(`<a class="btn" href="order.html#${job.id}">Continue work order (${v.pct}%)</a>`);
        if (can) P('to-art', 'Send to Art');
        break;
      case 'art':
        b.push(`<a class="btn" href="studio.html#${job.id}-i${idx + 1}">Open in 3D studio</a>`);
        b.push(`<a class="btn" href="order.html#${job.id}">Edit work order</a>`);
        if (can) P('send-proof', 'Send proof to customer');
        break;
      case 'proof':
        b.push(`<a class="btn primary" href="proof.html#${job.id}">Open customer proof</a>`);
        b.push(`<button class="btn" data-act="copy-proof">Copy proof link</button>`);
        if (can || S.role() === 'Art dept') P('pull-back', 'Pull back to Art', '');
        break;
      case 'approved':
        if (can) P('release', 'Release to production');
        b.push(`<button class="btn" data-act="revise">Request revision</button>`);
        break;
      case 'production': {
        const d = S.depts(job)[0];
        b.push(`<a class="btn primary" href="shop.html#${d}">Open shop floor</a>`);
        if (S.role() === 'Front desk' || S.role() === 'Owner') b.push(`<button class="btn" data-act="revise">Stop and revise</button>`);
        break;
      }
      case 'qc': if (can) P('qc', 'Run quality check'); break;
      case 'ready': if (can) P('pickup', 'Mark picked up'); b.push(`<button class="btn" data-act="copy-ready">Copy pickup text</button>`); break;
      case 'done': b.push('<span class="chip good">Closed out</span>'); break;
    }
    return b.join('');
  }

  async function onAct(e) {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'to-art' || act === 'send-proof') {
      const v = S.validate(job);
      if (v.miss.length) {
        const d = dialog(`<h3>${v.miss.length} required field${v.miss.length === 1 ? '' : 's'} still empty</h3><p class="muted small">${act === 'to-art' ? "Art can't start" : "The proof can't go out"} until every box is filled in. Use N/A or 0 where something doesn't apply.</p><div class="missing-list">${v.miss.slice(0, 14).map(m => `<span style="color:var(--bad)">${esc(m.section)}: ${esc(m.label)}</span>`).join('')}${v.miss.length > 14 ? `<span class="muted">and ${v.miss.length - 14} more</span>` : ''}</div><div class="modal-actions"><button class="btn" data-x>Close</button><a class="btn primary" href="order.html#${job.id}">Finish the work order</a></div>`);
        d.box.querySelector('[data-x]').onclick = d.close; return;
      }
      if (act === 'to-art') { S.move(job, 'art', 'All required fields complete'); toast('Sent to Art'); renderAll(); return; }
    }
    if (act === 'send-proof') {
      btn.disabled = true; btn.textContent = 'Saving mockups…';
      await ensureSnaps(false);
      S.move(job, 'proof', `Proof v${job.version} sent by ${job.customer.contactPref || 'email'} to ${job.order.approver || job.customer.name}`);
      renderAll(); proofDialog();
    }
    if (act === 'copy-proof') proofDialog();
    if (act === 'pull-back') {
      if (await confirmBox('Pull the proof back?', 'The customer link will show that a new proof is coming. The job goes back to Art.', 'Pull back')) { S.move(job, 'art', 'Proof pulled back for changes'); renderAll(); }
    }
    if (act === 'release') {
      if (!['Received', 'Waived'].includes(job.order.deposit)) {
        const ok = await confirmBox('Deposit not marked as received', `Deposit due is ${S.money(S.totals(job).deposit)}. Mark it received and release to production?`, 'Deposit received, release');
        if (!ok) return; job.order.deposit = 'Received'; S.log(job, 'Deposit received', S.money(S.totals(job).deposit));
      }
      job.production = {}; S.tasks(job).forEach(t => job.production[t.id] = 'todo');
      const d = S.depts(job).map(x => S.DEPTS.find(y => y.id === x).label).join(', ');
      S.move(job, 'production', `Tickets sent to ${d}`); toast(`Tickets sent to ${d}`); renderAll();
    }
    if (act === 'revise') {
      if (await confirmBox('Request a revision?', 'This unlocks the approved mockup, clears production tickets and sends the job back to Art. The customer will need to approve a new proof.', 'Unlock and send to Art')) {
        job.approval = null; job.version += 1; job.production = {};
        S.move(job, 'art', `Revision v${job.version} started`); renderAll();
      }
    }
    if (act === 'qc') qcDialog();
    if (act === 'pickup') {
      const t = S.totals(job);
      const d = dialog(`<h3>Close out ${job.id}</h3><div class="totals"><div><span>Order total</span><span>${S.money(t.total)}</span></div><div><span>Deposit</span><span>${job.order.deposit === 'Received' ? '−' + S.money(t.deposit) : 'not paid'}</span></div><div class="grand"><span>Balance due at pickup</span><span>${S.money(job.order.deposit === 'Received' ? t.total - t.deposit : t.total)}</span></div></div>
        <div class="checks"><label><input type="checkbox" id="paid"> Balance paid</label><label><input type="checkbox" id="counted"> Customer counted the order at the counter</label></div>
        <div class="modal-actions"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok disabled>Mark picked up</button></div>`);
      const ok = d.box.querySelector('[data-ok]'); const chk = () => ok.disabled = !(d.box.querySelector('#paid').checked && d.box.querySelector('#counted').checked);
      d.box.addEventListener('change', chk);
      d.box.querySelector('[data-x]').onclick = d.close;
      ok.onclick = () => { d.close(); S.move(job, 'done', 'Balance paid, picked up'); renderAll(); };
    }
    if (act === 'copy-ready') copy(`Hi ${job.customer.name.split(' ')[0]}, your order ${job.id} is ready for pickup at Bud's. Balance due: ${S.money(S.totals(job).total - (job.order.deposit === 'Received' ? S.totals(job).deposit : 0))}.`);
  }
  function proofDialog() {
    const link = new URL('proof.html#' + job.id, location.href).href;
    const msg = `Hi ${job.customer.name.split(' ')[0]}, your proof for order ${job.id} is ready. Please check sizes, colors and placement, then approve here: ${link}`;
    const d = dialog(`<h3>Proof is ready to send</h3><p class="muted small">Send by ${esc(job.customer.contactPref || 'email')} to ${esc(job.customer.phone)}${job.customer.email && job.customer.email !== 'N/A' ? ' · ' + esc(job.customer.email) : ''}</p><textarea class="copy-area" rows="4" readonly>${esc(msg)}</textarea><div class="modal-actions"><button class="btn" data-x>Close</button><button class="btn" data-copy>Copy message</button><a class="btn primary" href="proof.html#${job.id}">Open customer view</a></div>`);
    d.box.querySelector('[data-x]').onclick = d.close;
    d.box.querySelector('[data-copy]').onclick = () => copy(msg);
  }
  function qcDialog() {
    const d = dialog(`<h3>Quality check · ${job.id}</h3><p class="muted small">Count every piece against the approved size breakdown and compare to the locked mockup.</p>
      ${job.items.map((it, i) => `<div class="loc"><div class="loc-h"><b>${S.CATALOG[it.garment].label} · ${esc(it.colorName)}</b><span class="mono small">Ordered ${S.qty(it)}</span></div>
        <div class="grid2"><label class="f">Pieces counted<input type="number" min="0" data-count="${i}" inputmode="numeric"></label><div class="checks"><label><input type="checkbox" data-c="${i}"> Matches approved mockup</label><label><input type="checkbox" data-c="${i}"> Print / stitch quality OK</label></div></div></div>`).join('')}
      <p class="small" id="qc-note" style="color:var(--bad)"></p>
      <div class="modal-actions"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok disabled>Ready for pickup</button></div>`, { wide: true });
    const ok = d.box.querySelector('[data-ok]');
    const chk = () => {
      let good = true, msg = '';
      job.items.forEach((it, i) => {
        const n = parseInt(d.box.querySelector(`[data-count="${i}"]`).value, 10);
        if (isNaN(n) || n !== S.qty(it)) { good = false; if (!isNaN(n)) msg = `${S.CATALOG[it.garment].label}: counted ${n}, ordered ${S.qty(it)}. Find the missing pieces before releasing.`; }
      });
      if ($$('[data-c]', d.box).some(c => !c.checked)) good = false;
      ok.disabled = !good; d.box.querySelector('#qc-note').textContent = msg;
    };
    d.box.addEventListener('input', chk);
    d.box.querySelector('[data-x]').onclick = d.close;
    ok.onclick = () => { d.close(); S.move(job, 'ready', `Counted ${S.jobQty(job)}/${S.jobQty(job)}. Customer notified by ${job.customer.contactPref || 'text'}.`); renderAll(); };
  }

  function tabs() {
    $('#tabs').innerHTML = job.items.map((it, i) => `<button type="button" class="${i === idx ? 'on' : ''}" data-i="${i}">${Art.icon(it.garment, it.color)}${S.CATALOG[it.garment].label} <span class="mono small">${S.qty(it)}</span></button>`).join('');
    $('#tabs').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; idx = +b.dataset.i; showItem(); };
    const editable = ['intake', 'art'].includes(job.stage);
    $('#item-actions').innerHTML = editable ? `<a class="btn sm" href="studio.html#${job.id}-i${idx + 1}">Edit mockup in 3D</a><button class="btn sm" data-up>Upload Adobe mockup</button>` : '';
    const up = $('#item-actions [data-up]'); if (up) up.onclick = uploadMockup;
  }
  async function uploadMockup() {
    const f = await ArtFlow.pickFile(); if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      const img = await Art.loadImage(r.result); const d = Art.toDataURL(img, 1400, 'image/jpeg', 0.88);
      const id = S.addAsset(d.src, d.w, d.h, f.name, 'mockup');
      job.items[idx].artMockups = [...(job.items[idx].artMockups || []), id];
      S.log(job, 'Art dept mockup uploaded', f.name); S.putJob(job); showItem(); toast('Mockup attached to this item');
    };
    r.readAsDataURL(f);
  }

  function showItem() {
    const it = job.items[idx];
    tabs();
    viewer.setItem(it); viewer.ready();
    const locked = job.approval && job.approval.status === 'approved';
    $('#badge').innerHTML = `<span class="chip">${S.CATALOG[it.garment].label} · ${esc(it.colorName || 'color TBD')}</span>`;
    $('#lockbadge').innerHTML = locked ? `<span class="chip good">Locked · approved v${job.approval.version}</span>` : '';
    $('#snaps').innerHTML = ['front', 'back', 'three'].map(v => it.snaps && it.snaps[v] ? `<img src="${it.snaps[v]}" alt="${v} mockup">` : `<div class="ph">${v === 'three' ? '3/4' : v} view</div>`).join('');
    const sizes = S.CATALOG[it.garment].sizes;
    $('#spec').innerHTML = `<div class="ticket"><div class="ticket-in" style="display:grid;grid-template-columns:minmax(0,1fr);gap:14px">
      <div><p class="eyebrow">Garment</p><h2 style="margin-top:4px">${esc(it.style || 'Style not set')}</h2>
        <p class="muted"><span class="swatch" style="background:${it.color}"></span> ${esc(it.colorName || 'Color not set')}${it.color2 ? ` · <span class="swatch" style="background:${it.color2}"></span> back` : ''} · ${esc(it.fabric || 'fabric not set')}</p></div>
      <div><p class="eyebrow" style="margin-bottom:6px">Size breakdown</p><div class="sizes">${sizes.map(s => { const n = parseInt(it.sizes[s], 10) || 0; return `<div class="sz ${n ? '' : 'zero'}"><span>${s}</span><b>${it.sizes[s] === '' ? '–' : n}</b></div>`; }).join('')}<div class="sz total"><span>Total</span><b>${S.qty(it)}</b></div></div></div>
      <dl class="kv"><dt>Unit price</dt><dd class="mono">${S.money(S.unitPrice(it))}${it.price !== '' ? ' (set by hand)' : ''}</dd><dt>Print locations</dt><dd>${it.elements.length}</dd><dt>Ticket</dt><dd class="mono">${job.id}-${idx + 1} · v${job.version}</dd></dl>
    </div></div>`;
    $('#locs').innerHTML = `<h3 style="margin-bottom:8px">Print locations</h3><div class="tscroll"><table class="spec"><thead><tr><th>Location</th><th>Method · type</th><th class="num">Print size</th><th>Ink / thread colors</th><th>Prep</th><th>Placement</th><th>Notes</th></tr></thead><tbody>
      ${it.elements.map(el => { const z = S.zone(it.garment, el.zone); const b = S.elBox(el); const dark = S.isDark(it.color);
        const prep = el.method === 'screen' ? `${S.screens(el)} screens${el.underbase === 'Yes' ? ' incl. underbase' : ''}` : el.method === 'embroidery' ? `~${S.stitches(el).toLocaleString()} stitches` : el.method === 'dtf' ? 'Gang sheet' : el.method === 'vinyl' ? 'Weed + mirror' : '—';
        return `<tr><td><b>${esc(z ? z.label : el.zone)}</b><br><small class="muted">${el.type === 'text' ? `Text: “${esc(el.text)}”` : esc((S.asset(el.assetId) || {}).name || 'art')}</small></td>
          <td>${methodChip(el.method)}<br><small>${esc(el.printType || '—')}</small></td>
          <td class="num">${S.round(b.w, 2)}" × ${S.round(b.h, 2)}"${el.rot ? `<br><small>${el.rot}° rotated</small>` : ''}</td>
          <td>${esc(el.colorCount || '—')} · ${esc(el.colors || '—')}</td>
          <td>${prep}${el.method === 'screen' && dark && el.underbase !== 'Yes' ? '<br><small style="color:var(--warn)">Dark garment, no underbase</small>' : ''}</td>
          <td>${esc(el.placement || '—')}</td><td>${esc(el.notes || '—')}</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">No print locations yet</td></tr>'}
      </tbody></table></div>`;
    const am = it.artMockups || [];
    $('#artm').innerHTML = am.length ? `<h3 style="margin-bottom:8px">Art department files</h3><div class="snaps">${am.map(id => { const a = S.asset(id); return a ? `<figure style="margin:0"><img src="${a.src}" alt="${esc(a.name)}"><figcaption class="small muted">${esc(a.name)}</figcaption></figure>` : ''; }).join('')}</div>` : '';
  }

  function side() {
    const t = S.totals(job), c = job.customer, o = job.order;
    const ap = job.approval;
    $('#side').innerHTML = `
      ${ap && ap.status === 'approved' ? `<div class="callout good"><b>Approved by customer</b><span class="small">${esc(ap.by)} · initials <span class="initials" style="font-size:16px!important">${esc(ap.initials)}</span> · ${fmtTime(ap.at)} · proof v${ap.version}</span><span class="small">The mockup and specs are locked. Production works from this exact version.</span></div>`
        : job.stage === 'proof' ? `<div class="callout info"><b>Waiting on customer</b><span class="small">Proof v${job.version} sent to ${esc(o.approver || c.name)}.</span></div>` : ''}
      ${ap && ap.status === 'changes' && job.stage === 'art' ? `<div class="callout warn"><b>Customer asked for changes</b><span class="small">“${esc(ap.comment)}”</span></div>` : ''}
      <section class="panel"><div class="panel-h"><h3>Customer</h3><span class="small muted">${esc(c.source)}</span></div><div class="panel-b"><dl class="kv">
        <dt>Name</dt><dd>${esc(c.name)}</dd><dt>Business</dt><dd>${esc(c.org)}</dd><dt>Phone</dt><dd class="mono">${esc(c.phone)}</dd><dt>Email</dt><dd>${esc(c.email || '—')}</dd><dt>Proof by</dt><dd>${esc(c.contactPref || '—')}</dd></dl></div></section>
      <section class="panel"><div class="panel-h"><h3>Order</h3></div><div class="panel-b"><dl class="kv">
        <dt>Due</dt><dd>${fmtDate(o.due)}</dd><dt>Rush</dt><dd>${esc(o.rush || '—')}</dd><dt>Fulfillment</dt><dd>${esc(o.fulfillment || '—')}</dd><dt>Terms</dt><dd>${esc(o.terms || '—')}</dd><dt>Deposit</dt><dd>${esc(o.deposit || '—')}</dd><dt>PO</dt><dd>${esc(o.po || '—')}</dd><dt>Approver</dt><dd>${esc(o.approver || '—')}</dd><dt>Notes</dt><dd>${esc(o.notes || '—')}</dd></dl></div></section>
      <section class="panel"><div class="panel-h"><h3>Invoice</h3><a class="small" href="proof.html#${job.id}">Customer view</a></div><div class="panel-b"><div class="totals">
        ${t.lines.map(l => `<div><span>${l.qty} × ${esc(S.CATALOG[l.item.garment].label)} @ ${S.money(l.unit)}</span><span>${S.money(l.amount)}</span></div>`).join('')}
        ${t.setups.map(s => `<div class="small muted"><span>${esc(s.label)}</span><span>${S.money(s.amount)}</span></div>`).join('')}
        ${t.discount ? `<div><span>Quantity break ${Math.round(t.brk * 100)}%</span><span>−${S.money(t.discount)}</span></div>` : ''}
        <div class="small muted"><span>Sales tax 8.25%</span><span>${S.money(t.tax)}</span></div>
        <div class="grand"><span>Total</span><span>${S.money(t.total)}</span></div>
        <div class="small"><span>50% deposit</span><span>${S.money(t.deposit)} · ${esc(o.deposit || '—')}</span></div></div></div></section>
      <section class="panel"><div class="panel-h"><h3>History</h3><span class="small muted">${job.history.length} events</span></div><div class="panel-b"><div class="timeline">
        ${job.history.slice().reverse().map(h => `<div class="tl"><i></i><div><b>${esc(h.action)}</b><small>${esc(h.who)} · ${fmtTime(h.at)}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div></div>`).join('')}
      </div></div></section>`;
  }

  function renderAll() { job = S.job(job.id); header(); showItem(); side(); }
  document.addEventListener('rolechange', renderAll);
  renderAll();
  await viewer.ready();
  if (job.items.some(it => MockupViewer.needsSnaps(it))) { await ensureSnaps(false); showItem(); }
})();
