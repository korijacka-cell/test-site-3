(async function () {
  'use strict';
  const S = Store, { $, esc, shell, dueChip, methodChip, thumb, ago, remember, recall } = UI;
  await S.ready();
  shell('board');
  const app = $('#app');
  let q = recall('board.q') || '', method = recall('board.m') || '', showDone = false;

  const MY = { 'Front desk': ['intake', 'approved', 'qc', 'ready'], 'Art dept': ['art'], 'Owner': [] };
  function render() {
    const role = S.role();
    const all = S.jobs();
    const jobs = all.filter(j => {
      const hay = [j.id, j.customer.name, j.customer.org, ...j.items.map(i => i.style + ' ' + i.colorName)].join(' ').toLowerCase();
      if (q && !hay.includes(q.toLowerCase())) return false;
      if (method && !j.items.some(i => i.elements.some(e => e.method === method))) return false;
      return true;
    });
    const open = all.filter(j => j.stage !== 'done');
    const pieces = all.filter(j => j.stage === 'production').reduce((a, j) => a + S.jobQty(j), 0);
    const waiting = all.filter(j => j.stage === 'proof').length;
    const overdue = all.filter(j => S.overdue(j)).length;
    const week = open.filter(j => { const d = S.daysLeft(j); return d !== null && d >= 0 && d <= 7; }).length;
    const deptRole = S.DEPTS.find(d => d.label === role);
    const mine = MY[role] || [];
    const myCount = open.filter(j => mine.includes(j.stage)).length;
    const stages = S.STAGES.filter(s => showDone || s.id !== 'done');

    app.innerHTML = `
      <div class="page-h">
        <div><p class="eyebrow">Bud's order pipeline</p><h1>Job board</h1>
          <p class="muted">Every order is one card. It moves left to right, and everybody sees the same card.</p></div>
        <div class="actions">
          <input id="q" type="search" placeholder="Search job, customer, style" value="${esc(q)}" style="width:220px" aria-label="Search jobs">
          <select id="m" aria-label="Filter by method" style="width:auto"><option value="">All methods</option>${Object.entries(S.METHODS).map(([k, m]) => `<option value="${k}" ${k === method ? 'selected' : ''}>${m.label}</option>`).join('')}</select>
          <a class="btn primary" href="order.html">+ New work order</a>
        </div>
      </div>
      ${deptRole ? `<div class="callout info" style="margin-bottom:14px"><b>${esc(role)} view.</b> Your print tickets live on the shop floor. <a href="shop.html#${deptRole.id}">Open the ${esc(deptRole.label)} board</a></div>`
        : mine.length ? `<div class="callout info" style="margin-bottom:14px"><span><b>${esc(role)} view.</b> ${myCount ? `${myCount} job${myCount === 1 ? '' : 's'} waiting on you, highlighted below.` : 'Nothing is waiting on you right now.'}</span></div>` : ''}
      <div class="stats">
        <div class="stat"><span class="eyebrow">Open jobs</span><b>${open.length}</b></div>
        <div class="stat"><span class="eyebrow">Pieces on the presses</span><b>${pieces}</b></div>
        <div class="stat"><span class="eyebrow">Waiting on customer</span><b>${waiting}</b></div>
        <div class="stat"><span class="eyebrow">Due in 7 days</span><b>${week}</b></div>
        <div class="stat ${overdue ? 'alert' : ''}"><span class="eyebrow">Overdue</span><b>${overdue}</b></div>
      </div>
      <div class="board" role="list">
        ${stages.map(st => {
          const list = jobs.filter(j => j.stage === st.id).sort((a, b) => (a.order.due || '9').localeCompare(b.order.due || '9'));
          const hl = mine.includes(st.id);
          return `<section class="col" role="listitem" style="${hl ? 'border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset' : ''}">
            <div class="col-h"><div><h3>${st.label}</h3><small>${st.owner}</small></div><span class="count">${list.length}</span></div>
            ${list.length ? list.map(card).join('') : `<div class="empty">${st.hint}</div>`}
          </section>`;
        }).join('')}
      </div>
      <p style="margin-top:10px"><button class="linkish" id="toggle-done" type="button">${showDone ? 'Hide' : 'Show'} picked-up jobs (${all.filter(j => j.stage === 'done').length})</button></p>`;
    $('#q').addEventListener('input', (e) => { q = e.target.value; remember('board.q', q); render(); const i = $('#q'); i.focus(); i.setSelectionRange(q.length, q.length); });
    $('#m').addEventListener('change', (e) => { method = e.target.value; remember('board.m', method); render(); });
    $('#toggle-done').addEventListener('click', () => { showDone = !showDone; render(); });
  }
  function card(j) {
    const methods = [...new Set(j.items.flatMap(i => i.elements.map(e => e.method)).filter(Boolean))];
    const v = S.validate(j);
    const extra = j.stage === 'intake' ? `<span class="chip ${v.pct === 100 ? 'good' : 'warn'}">${v.pct}% filled</span>`
      : j.stage === 'production' ? (() => { const t = S.tasks(j); const d = t.filter(x => x.status === 'done').length; return `<span class="chip">${d}/${t.length} prints done</span>`; })()
      : j.stage === 'proof' ? `<span class="chip">Sent ${ago(j.history.slice().reverse().find(h => /Proof/.test(h.action))?.at || j.updated)}</span>` : '';
    return `<a class="jcard" data-id="${j.id}" href="job.html#${j.id}">
      <span class="thumbs">${thumb(j.items[0])}</span>
      <span><span class="id">${j.id} · ${S.jobQty(j)} pcs</span>
        <span class="name" style="display:block">${esc(j.customer.org && j.customer.org !== 'N/A' ? j.customer.org : j.customer.name || 'New customer')}</span>
        <span class="meta">${dueChip(j)}${j.order.rush === 'Yes' ? '<span class="chip bad">Rush</span>' : ''}${methods.map(methodChip).join('')}${extra}</span>
      </span></a>`;
  }
  render();
  document.addEventListener('rolechange', render);
  if (window.MockupViewer) MockupViewer.backfill(S.jobs(), (j) => { const c = document.querySelector(`.jcard[data-id="${j.id}"] .thumbs`); if (c) c.innerHTML = thumb(j.items[0]); });
})();
