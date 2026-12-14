/* Stitchboard shared UI: header, role switcher, toasts, dialogs, small helpers. */
(function (global) {
  'use strict';
  const S = global.Store;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const NAV = [
    { id: 'board', href: 'index.html', label: 'Job board' },
    { id: 'order', href: 'order.html', label: 'New order' },
    { id: 'studio', href: 'studio.html', label: '3D studio' },
    { id: 'shop', href: 'shop.html', label: 'Shop floor' },
    { id: 'proposal', href: 'proposal.html', label: 'Proposal' }
  ];
  const SPOOL = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="7" y="3" width="18" height="4" rx="1.5" fill="currentColor"/><rect x="7" y="25" width="18" height="4" rx="1.5" fill="currentColor"/><rect x="10" y="7" width="12" height="18" fill="var(--accent)"/><path d="M10 10l12 3M10 14l12 3M10 18l12 3M10 22l12 2" stroke="var(--surface)" stroke-width="1.3"/><path d="M22 16c4 1 5 5 3 9" stroke="var(--accent)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';

  function shell(active) {
    const h = document.createElement('header'); h.className = 'bar';
    h.innerHTML = `<div class="bar-in">
      <a class="brand" href="index.html">${SPOOL}<span><b>Stitchboard</b><small>Concept demo for Bud's Embroidery</small></span></a>
      <nav class="nav" aria-label="Main">${NAV.map(n => `<a href="${n.href}" class="${n.id === active ? 'on' : ''}" ${n.id === active ? 'aria-current="page"' : ''}>${n.label}</a>`).join('')}</nav>
      <label class="role"><span>Viewing as</span><select id="role-select">${S.ROLES.map(r => `<option ${r === S.role() ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    </div>`;
    document.body.prepend(h);
    $('#role-select').addEventListener('change', (e) => { S.setRole(e.target.value); toast(`Now viewing as ${e.target.value}`); document.dispatchEvent(new CustomEvent('rolechange')); });
    const f = document.createElement('footer'); f.className = 'foot';
    f.innerHTML = `<div class="foot-in"><span>Stitchboard concept by <b>Top Hat Media</b> · tophatmedia.net · (210) 740-2999</span><span>Demo data · customers and logos are fictional · <button class="linkish" id="reset-demo" type="button">Reset demo data</button></span></div>`;
    document.body.append(f);
    $('#reset-demo').addEventListener('click', async () => {
      const ok = await confirmBox('Reset the demo?', 'This puts every sample job back the way it started and removes jobs you added in this browser.', 'Reset demo');
      if (ok) { S.reset(); location.reload(); }
    });
  }

  let toastWrap;
  function toast(msg, kind = 'ok') {
    if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toasts'; toastWrap.setAttribute('role', 'status'); document.body.append(toastWrap); }
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg;
    toastWrap.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  }

  function dialog(html, { wide } = {}) {
    const d = document.createElement('div'); d.className = 'modal-back';
    d.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.append(d);
    const close = () => d.remove();
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    return { root: d, close, box: d.firstElementChild };
  }
  function confirmBox(title, body, okLabel = 'Confirm') {
    return new Promise(res => {
      const d = dialog(`<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p><div class="modal-actions"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>${esc(okLabel)}</button></div>`);
      d.box.querySelector('[data-x]').onclick = () => { d.close(); res(false); };
      d.box.querySelector('[data-ok]').onclick = () => { d.close(); res(true); };
    });
  }

  const fmtDate = (iso) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '—';
  const fmtTime = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const ago = (t) => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    const d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago');
  };
  function dueChip(job) {
    const d = S.daysLeft(job); if (d === null) return '<span class="chip">No due date</span>';
    if (['done'].includes(job.stage)) return `<span class="chip">Due ${fmtDate(job.order.due)}</span>`;
    if (d < 0 && job.stage !== 'ready') return `<span class="chip bad">Overdue ${-d}d</span>`;
    if (d === 0) return '<span class="chip warn">Due today</span>';
    if (d <= 2) return `<span class="chip warn">Due in ${d}d</span>`;
    return `<span class="chip">Due ${fmtDate(job.order.due)}</span>`;
  }
  const methodChip = (m) => S.METHODS[m] ? `<span class="chip m-${m}">${S.METHODS[m].label}</span>` : '';
  const stagePill = (id) => `<span class="stage s-${id}">${esc(S.stage(id).label)}</span>`;
  function thumb(item, view = 'front') {
    if (item.snaps && item.snaps[view]) return `<img class="thumb-img" src="${item.snaps[view]}" alt="${esc(S.CATALOG[item.garment].label)} mockup">`;
    return `<span class="thumb-ico">${global.Art.icon(item.garment, item.color)}</span>`;
  }
  const hashId = () => decodeURIComponent((location.hash || '').slice(1));
  const remember = (k, v) => { try { v === undefined ? localStorage.removeItem('sb.' + k) : localStorage.setItem('sb.' + k, v); } catch (e) {} };
  const recall = (k) => { try { return localStorage.getItem('sb.' + k); } catch (e) { return null; } };

  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); toast('Copied'); }
    catch (e) {
      const d = dialog(`<h3>Copy this</h3><textarea class="copy-area" rows="6" readonly>${esc(text)}</textarea><div class="modal-actions"><button class="btn primary" data-x>Done</button></div>`);
      const ta = d.box.querySelector('textarea'); ta.focus(); ta.select();
      d.box.querySelector('[data-x]').onclick = d.close;
    }
  }

  global.UI = { $, $$, esc, shell, toast, dialog, confirmBox, fmtDate, fmtTime, ago, dueChip, methodChip, stagePill, thumb, hashId, remember, recall, copy };
})(window);
