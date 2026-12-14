(async function () {
  'use strict';
  const S = Store, { $, esc, shell, toast, dueChip, methodChip, hashId, fmtDate } = UI;
  await S.ready();
  shell('shop');
  const app = $('#app');
  const roleDept = () => (S.DEPTS.find(d => d.label === S.role()) || {}).id;
  let dept = hashId() || roleDept() || 'screen';
  if (!S.DEPTS.some(d => d.id === dept)) dept = 'screen';
  window.addEventListener('hashchange', () => { dept = hashId() || dept; render(); });

  function allTasks(stage) { return S.jobs().filter(j => j.stage === stage).flatMap(j => S.tasks(j)); }
  function render() {
    const live = allTasks('production');
    const next = allTasks('approved').filter(t => t.dept === dept);
    const mine = live.filter(t => t.dept === dept).sort((a, b) => (a.job.order.due || '').localeCompare(b.job.order.due || ''));
    const lanes = [['todo', 'To do'], ['running', 'On the press'], ['done', 'Done']];
    const D = S.DEPTS.find(d => d.id === dept);
    app.innerHTML = `
      <div class="page-h"><div><p class="eyebrow">Shop floor</p><h1>${esc(D.label)} tickets</h1>
        <p class="muted">Each ticket shows the approved mockup and the exact specs. Nothing comes from an email.</p></div></div>
      <nav class="dept-tabs" aria-label="Departments">${S.DEPTS.map(d => { const n = live.filter(t => t.dept === d.id && t.status !== 'done').length; return `<a href="#${d.id}" class="${d.id === dept ? 'on' : ''}">${d.label} <span class="count">${n}</span></a>`; }).join('')}</nav>
      <div class="lanes">${lanes.map(([st, label]) => {
        const list = mine.filter(t => t.status === st);
        return `<section class="col"><div class="col-h"><h3>${label}</h3><span class="count">${list.length}</span></div>${list.length ? list.map(t => task(t)).join('') : `<div class="empty">${st === 'todo' ? 'No tickets waiting' : st === 'running' ? 'Nothing on the press' : 'Nothing finished yet'}</div>`}</section>`;
      }).join('')}</div>
      ${next.length ? `<h3 style="margin:22px 0 10px">Coming next · approved, waiting on the front desk to release</h3><div class="lanes">${next.map(t => task(t, true)).join('')}</div>` : ''}`;
    app.onclick = onClick;
  }
  function task(t, preview) {
    const { job, item, el } = t;
    const z = S.zone(item.garment, el.zone); const b = S.elBox(el);
    const view = el.surface === 'back' ? 'back' : 'front';
    const prep = el.method === 'screen' ? `${S.screens(el)} screens` : el.method === 'embroidery' ? `~${S.stitches(el).toLocaleString()} st` : el.method === 'dtf' ? 'Gang sheet' : 'Mirror + weed';
    const sizes = S.CATALOG[item.garment].sizes.filter(s => (parseInt(item.sizes[s], 10) || 0) > 0).map(s => `${s} ${item.sizes[s]}`).join(' · ');
    return `<article class="task" style="${preview ? 'opacity:.72' : ''}">
      <div class="task-top"><span class="thumbs">${item.snaps && item.snaps[view] ? `<img class="thumb-img" src="${item.snaps[view]}" alt="Approved mockup">` : `<span class="thumb-ico">${Art.icon(item.garment, item.color)}</span>`}</span>
        <div style="min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:4px;align-content:start"><span class="mono small muted">${job.id}-${t.itemIndex + 1} · v${job.approval ? job.approval.version : job.version}</span>
          <b style="line-height:1.25">${esc(z.label)} · ${esc(S.CATALOG[item.garment].label)}</b>
          <span class="small muted">${esc(job.customer.org && job.customer.org !== 'N/A' ? job.customer.org : job.customer.name)}</span>
          <span class="actions" style="gap:4px">${methodChip(el.method)}${dueChip(job)}${job.order.rush === 'Yes' ? '<span class="chip bad">Rush</span>' : ''}</span></div></div>
      <div class="specline"><div><span>Print size</span><b>${S.round(b.w, 2)}×${S.round(b.h, 2)}"</b></div><div><span>Type</span><b>${esc(el.printType)}</b></div><div><span>Pieces</span><b>${S.qty(item)}</b></div></div>
      <div class="specline"><div><span>Garment</span><b>${esc(item.colorName)}</b></div><div><span>Prep</span><b>${prep}</b></div><div><span>Underbase</span><b>${esc(el.underbase)}</b></div></div>
      <div class="specline" style="grid-template-columns:1fr"><div><span>Colors</span><b>${esc(el.colorCount)} · ${esc(el.colors)}</b></div></div>
      <div class="specline" style="grid-template-columns:1fr"><div><span>Placement</span><b style="font-family:var(--f-body);font-weight:550">${esc(el.placement)}</b></div></div>
      <div class="specline" style="grid-template-columns:1fr"><div><span>Sizes</span><b>${sizes}</b></div></div>
      ${el.notes && el.notes !== 'N/A' ? `<div class="specline" style="grid-template-columns:1fr"><div><span>Notes</span><b style="font-family:var(--f-body);font-weight:550">${esc(el.notes)}</b></div></div>` : ''}
      <div class="task-actions">${preview ? '<span class="small muted">Not released yet</span>' : t.status === 'todo' ? `<button class="btn sm primary" data-t="${t.id}" data-j="${job.id}" data-s="running">Start</button>` : t.status === 'running' ? `<button class="btn sm good" data-t="${t.id}" data-j="${job.id}" data-s="done">Mark done</button><button class="btn sm ghost" data-t="${t.id}" data-j="${job.id}" data-s="todo">Back to to-do</button>` : `<button class="btn sm ghost" data-t="${t.id}" data-j="${job.id}" data-s="running">Reopen</button>`}<a class="btn sm" href="job.html#${job.id}">Full ticket</a></div>
    </article>`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const job = S.job(b.dataset.j); job.production[b.dataset.t] = b.dataset.s;
    const t = S.tasks(job).find(x => x.id === b.dataset.t); const z = S.zone(t.item.garment, t.el.zone);
    S.log(job, b.dataset.s === 'running' ? 'Started printing' : b.dataset.s === 'done' ? 'Finished printing' : 'Moved back to to-do', `${z.label} · ${S.CATALOG[t.item.garment].label} · ${S.qty(t.item)} pcs`);
    if (S.tasks(job).every(x => x.status === 'done')) {
      S.move(job, 'qc', 'All print locations finished');
      toast(`${job.id} is done on every press. Sent to the front desk for a quality check.`);
    } else { S.putJob(job); toast(b.dataset.s === 'done' ? 'Marked done' : b.dataset.s === 'running' ? 'On the press' : 'Moved back'); }
    render();
  }
  render();
  if (window.MockupViewer) MockupViewer.backfill(S.jobs().filter(j => ['approved', 'production'].includes(j.stage)), () => render());
  document.addEventListener('rolechange', () => { const d = roleDept(); if (d) { location.hash = d; } });
})();
