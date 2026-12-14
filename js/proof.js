(async function () {
  'use strict';
  const S = Store, { $, $$, esc, shell, toast, fmtDate, fmtTime, thumb, stagePill, hashId, recall, remember } = UI;
  await S.ready();
  shell('');
  const app = $('#app');
  let job = S.job(hashId() || recall('job'));
  window.addEventListener('hashchange', () => location.reload());
  if (!job) {
    app.innerHTML = `<div class="proof-wrap"><h1>Customer proofs</h1><p class="muted" style="margin:6px 0 16px">Pick a job to see the page the customer gets.</p><div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px">${S.jobs().map(j => `<a class="jcard" href="proof.html#${j.id}"><span class="thumbs">${thumb(j.items[0])}</span><span><span class="id">${j.id}</span><span class="name" style="display:block">${esc(j.customer.org || j.customer.name)}</span>${stagePill(j.stage)}</span></a>`).join('')}</div></div>`;
    return;
  }
  remember('job', job.id);
  document.title = `Proof ${job.id} · Stitchboard`;
  let idx = 0, viewer = null;
  const first = (job.customer.name || '').split(' ')[0] || 'there';
  const ap = () => job.approval;

  function locLine(it, el) {
    const z = S.zone(it.garment, el.zone); const b = S.elBox(el);
    return `<tr><td><b>${esc(z ? z.label : el.zone)}</b></td><td>${esc(S.METHODS[el.method] ? S.METHODS[el.method].label : '—')}<br><small class="muted">${esc(el.printType)}</small></td><td class="num">${S.round(b.w, 2)}" × ${S.round(b.h, 2)}"</td><td>${esc(el.colors)}</td>${el.type === 'text' ? `<td>Text reads: <b>“${esc(el.text)}”</b></td>` : '<td>Your logo</td>'}</tr>`;
  }
  function render() {
    const t = S.totals(job);
    if (viewer) viewer.destroy();
    const approved = ap() && ap().status === 'approved' && S.stageIndex(job.stage) >= S.stageIndex('approved');
    const waiting = job.stage === 'proof';
    const notYet = S.stageIndex(job.stage) < S.stageIndex('proof');
    app.innerHTML = `<div class="proof-wrap" style="display:grid;grid-template-columns:minmax(0,1fr);gap:16px">
      <div class="callout info"><span class="small"><b>Customer view.</b> This is the page ${esc(job.customer.name)} opens from the text or email. <a href="job.html#${job.id}">Back to the job ticket</a></span></div>
      <div class="ticket"><div class="ticket-in" style="display:grid;grid-template-columns:minmax(0,1fr);gap:18px">
        <div class="proof-h">
          <div><p class="eyebrow">Proof and invoice · Bud's Embroidery &amp; Screen Print (demo)</p><h1 style="margin-top:4px">Hi ${esc(first)}, here's your order</h1>
            <p class="muted">${esc(job.customer.org && job.customer.org !== 'N/A' ? job.customer.org + ' · ' : '')}Order ${job.id} · proof v${job.version} · due ${fmtDate(job.order.due)}</p></div>
          <div>${approved ? `<span class="chip good" style="font-size:13px;padding:8px 12px">Approved ${fmtTime(ap().at)}</span>` : waiting ? '<span class="chip warn" style="font-size:13px;padding:8px 12px">Waiting for your approval</span>' : notYet ? '<span class="chip">Proof in progress</span>' : ''}</div>
        </div>
        ${notYet ? `<div class="callout ${ap() && ap().status === 'changes' ? 'warn' : 'info'}"><b>${ap() && ap().status === 'changes' ? 'Thanks, we got your changes.' : 'Your proof is being prepared.'}</b><span class="small">${ap() && ap().status === 'changes' ? `You asked: “${esc(ap().comment)}”. ` : ''}We'll text you when the new proof is ready.</span></div>` : ''}
        <div><div class="tabs" id="tabs" style="margin-bottom:10px"></div>
          <div class="stage3d" id="stage" style="height:420px"><span class="badge"><span class="chip">Drag to turn it around</span></span>
            <div class="views" id="views">${[['front', 'Front'], ['back', 'Back'], ['three', '3/4'], ['left', 'Left'], ['right', 'Right']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}<button type="button" data-spin>Spin</button></div></div></div>
        ${job.items.map((it, i) => `<section style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px">
          <h2>${S.qty(it)} × ${esc(S.CATALOG[it.garment].label)} · ${esc(it.style)} · <span class="swatch" style="background:${it.color}"></span> ${esc(it.colorName)}</h2>
          <div class="proof-grid">${['front', 'back', 'three'].map(v => it.snaps && it.snaps[v] ? `<img src="${it.snaps[v]}" alt="${v} view">` : '').join('')}</div>
          <div class="tscroll"><table class="spec"><thead><tr><th>Where</th><th>How</th><th class="num">Size</th><th>Colors</th><th>Design</th></tr></thead><tbody>${it.elements.map(el => locLine(it, el)).join('')}</tbody></table></div>
          <div class="sizes">${S.CATALOG[it.garment].sizes.filter(s => (parseInt(it.sizes[s], 10) || 0) > 0).map(s => `<div class="sz"><span>${s}</span><b>${it.sizes[s]}</b></div>`).join('')}<div class="sz total"><span>Total</span><b>${S.qty(it)}</b></div></div>
        </section>`).join('')}
        <section><h2 style="margin-bottom:8px">Invoice</h2><div class="tscroll"><table class="spec"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Each</th><th class="num">Amount</th></tr></thead><tbody>
          ${t.lines.map(l => `<tr><td>${esc(l.label)}${l.upTotal ? `<br><small class="muted">Includes ${S.money(l.upTotal)} for 2XL+ sizes</small>` : ''}</td><td class="num">${l.qty}</td><td class="num">${S.money(l.unit)}</td><td class="num">${S.money(l.amount)}</td></tr>`).join('')}
          ${t.setups.map(s => `<tr><td>${esc(s.label)}</td><td class="num">1</td><td class="num">${S.money(s.amount)}</td><td class="num">${S.money(s.amount)}</td></tr>`).join('')}
          ${t.discount ? `<tr><td>Quantity break (${Math.round(t.brk * 100)}%)</td><td></td><td></td><td class="num">−${S.money(t.discount)}</td></tr>` : ''}
          <tr><td>Sales tax 8.25%</td><td></td><td></td><td class="num">${S.money(t.tax)}</td></tr>
          <tr><td><b>Total</b></td><td></td><td></td><td class="num"><b>${S.money(t.total)}</b></td></tr>
          <tr><td>Deposit to start production (50%)</td><td></td><td></td><td class="num">${S.money(t.deposit)} · ${esc(job.order.deposit === 'Received' ? 'paid' : 'due')}</td></tr>
        </tbody></table></div></section>
        ${waiting ? approveForm() : ''}
        ${approved ? `<div class="callout good"><b>Approved by ${esc(ap().by)} <span class="initials" style="font-size:18px!important;margin-left:6px">${esc(ap().initials)}</span></b><span class="small">${fmtTime(ap().at)} · proof v${ap().version}. Your order is ${esc(S.stage(job.stage).label.toLowerCase())}. We'll text you when it's ready.</span></div>` : ''}
      </div></div></div>`;
    tabs();
    viewer = new MockupViewer($('#stage'), { startView: 'three' });
    viewer.setItem(job.items[idx]); viewer.ready();
    $('#views').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.spin !== undefined) { const on = !viewer.controls.autoRotate; viewer.spin(on); b.classList.toggle('on', on); return; } viewer.setView(b.dataset.v); };
    if (waiting) bindForm();
  }
  function tabs() {
    $('#tabs').innerHTML = job.items.length > 1 ? job.items.map((it, i) => `<button type="button" class="${i === idx ? 'on' : ''}" data-i="${i}">${Art.icon(it.garment, it.color)}${S.CATALOG[it.garment].label}</button>`).join('') : '';
    $('#tabs').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; idx = +b.dataset.i; viewer.setItem(job.items[idx]); viewer.ready(); tabs(); };
  }
  const CHECKS = ['Sizes and quantities are correct', 'Garment style and color are correct', 'Print colors, sizes and placement are correct', 'Names, numbers and spelling are correct', 'I understand production starts after I approve, and changes after approval may cost extra'];
  function approveForm() {
    return `<section class="panel" id="approve"><div class="panel-h"><h2>Approve your proof</h2><span class="small muted">Every box is required</span></div><div class="panel-b sign">
      <div class="checks">${CHECKS.map((c, i) => `<label><input type="checkbox" data-ac="${i}"> ${esc(c)}</label>`).join('')}</div>
      <div class="grid2"><label class="f"><span class="req">Your name</span><input id="a-name" value="${esc(job.order.approver || job.customer.name)}"></label>
        <label class="f"><span class="req">Initials</span><input id="a-init" class="initials" maxlength="4" placeholder="${esc((job.customer.name || '').split(' ').map(w => w[0]).join('').slice(0, 3))}"></label></div>
      <div class="actions"><button class="btn primary" id="a-ok" disabled>Approve and start production</button><button class="btn" id="a-chg">Request changes</button></div>
      <div id="chg" hidden style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px"><label class="f"><span class="req">What should we change?</span><textarea id="a-note" rows="3" placeholder="Example: make the back star a little smaller and move the hat text higher"></textarea></label><div class="actions"><button class="btn" id="a-send">Send changes to the art department</button></div></div>
    </div></section>`;
  }
  function bindForm() {
    const ok = $('#a-ok');
    const chk = () => { ok.disabled = !($$('[data-ac]').every(c => c.checked) && $('#a-name').value.trim() && $('#a-init').value.trim()); };
    $('#approve').addEventListener('input', chk); $('#approve').addEventListener('change', chk);
    ok.onclick = () => {
      job.approval = { status: 'approved', by: $('#a-name').value.trim(), initials: $('#a-init').value.trim().toUpperCase(), at: Date.now(), version: job.version };
      S.move(job, 'approved', `Approved proof v${job.version} · ${job.approval.initials}`, 'Customer');
      toast('Approved. Thank you!'); window.scrollTo({ top: 0, behavior: 'smooth' }); render();
    };
    $('#a-chg').onclick = () => { const c = $('#chg'); c.hidden = !c.hidden; if (!c.hidden) $('#a-note').focus(); };
    $('#a-send').onclick = () => {
      const note = $('#a-note').value.trim();
      if (!note) { toast('Tell us what to change so the art department knows what to fix.', 'bad'); $('#a-note').focus(); return; }
      job.approval = { status: 'changes', comment: note, by: $('#a-name').value.trim() || job.customer.name, at: Date.now(), version: job.version };
      job.version += 1;
      S.move(job, 'art', `Customer requested changes: “${note}”`, 'Customer');
      toast('Sent to the art department'); render();
    };
  }
  render();
  if (job.items.some(it => MockupViewer.needsSnaps(it))) {
    const host = Object.assign(document.createElement('div'), { style: 'position:fixed;left:-9999px;top:0;width:600px;height:600px' });
    document.body.append(host);
    const v = new MockupViewer(host);
    for (const it of job.items) if (MockupViewer.needsSnaps(it)) { v.setItem(it); await v.ready(); it.snaps = v.snapshots(); it.snapsStale = false; it.snapsV = MockupViewer.SNAP_V; }
    v.destroy(); v.el.remove(); S.putJob(job); render();
  }
})();
