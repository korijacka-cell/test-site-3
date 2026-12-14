/* Stitchboard data layer.
   DEMO: every job is saved in this browser (localStorage) so the prototype runs anywhere.
   LIVE BUILD: replace the Adapter below with Supabase calls (tables in supabase/schema.sql).
   Nothing else in the app talks to storage directly. */
(function (global) {
  'use strict';
  const KEY = 'stitchboard.v4';
  const ROLE_KEY = 'stitchboard.role';

  const Adapter = {
    read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    write(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  };

  /* ---------- Reference data ---------- */
  const CATALOG = {
    tee: { label: 'T-shirt', price: 6.5, sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], upcharge: { '2XL': 2, '3XL': 3 },
      styles: ['Gildan 64000 Softstyle', 'Bella+Canvas 3001', 'Comfort Colors 1717', 'Next Level 3600'] },
    polo: { label: 'Polo', price: 17, sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], upcharge: { '2XL': 2, '3XL': 3 },
      styles: ['Port Authority K500', 'Sport-Tek ST550', 'Nike Dri-FIT 838956'] },
    hoodie: { label: 'Hoodie', price: 21, sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], upcharge: { '2XL': 3, '3XL': 4 },
      styles: ['Independent SS4500', 'Gildan 18500', 'Champion S700'] },
    shorts: { label: 'Shorts', price: 11, sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], upcharge: { '2XL': 2, '3XL': 3 },
      styles: ['Badger 4107 Mesh', 'Augusta 1420 Mesh', 'Champion 8187 Gym'] },
    hat: { label: 'Hat', price: 9.5, sizes: ['OSFA'], upcharge: {},
      styles: ['Richardson 112 Trucker', 'Flexfit 6277', 'Yupoong 6089 Snapback'] }
  };
  const COLORS = [
    ['Black', '#1b1c1f'], ['White', '#f4f4f1'], ['Navy', '#1f2a44'], ['Royal', '#2b4fb3'], ['Red', '#b8202d'],
    ['Cardinal', '#7e1f2a'], ['Forest', '#24452f'], ['Kelly', '#1f8a4c'], ['Sport Grey', '#a7a9ac'], ['Charcoal', '#45484f'],
    ['Maroon', '#5a1d2a'], ['Gold', '#e4a52a'], ['Orange', '#e8641b'], ['Purple', '#4b2c7f'], ['Sand', '#d8c7a6'], ['Light Blue', '#9fc3e6']
  ];
  const FABRICS = ['100% cotton', '50/50 cotton/poly', 'Tri-blend', '100% polyester', 'Cotton/poly fleece', 'Poly mesh', 'Cotton twill', 'Cotton/poly front, poly mesh back'];
  const METHODS = {
    screen: { label: 'Screen print', dept: 'screen', types: ['Plastisol (standard)', 'Water-based (soft hand)', 'Discharge', 'Puff', 'High density', 'Metallic', 'Glitter', 'Glow in the dark', 'Simulated process'] },
    dtf: { label: 'DTF transfer', dept: 'dtf', types: ['Standard DTF', 'Glitter DTF', 'Glow DTF', 'Metallic DTF'] },
    embroidery: { label: 'Embroidery', dept: 'embroidery', types: ['Flat embroidery', '3D puff embroidery', 'Appliqué', 'Patch (woven)', 'Patch (leather)'] },
    vinyl: { label: 'Heat transfer vinyl', dept: 'vinyl', types: ['Standard HTV', 'Glitter HTV', 'Reflective HTV', 'Flock HTV'] }
  };
  const DEPTS = [
    { id: 'screen', label: 'Screen Print' }, { id: 'dtf', label: 'DTF' },
    { id: 'embroidery', label: 'Embroidery' }, { id: 'vinyl', label: 'Vinyl' }
  ];
  const STAGES = [
    { id: 'intake', label: 'Intake', owner: 'Front desk', hint: 'Work order being filled out' },
    { id: 'art', label: 'Art', owner: 'Art dept', hint: 'Mockups in progress' },
    { id: 'proof', label: 'Proof sent', owner: 'Customer', hint: 'Waiting on customer approval' },
    { id: 'approved', label: 'Approved', owner: 'Front desk', hint: 'Approved, ready to release' },
    { id: 'production', label: 'Production', owner: 'Shop floor', hint: 'On the presses' },
    { id: 'qc', label: 'Quality check', owner: 'Front desk', hint: 'Count and check vs. proof' },
    { id: 'ready', label: 'Ready for pickup', owner: 'Front desk', hint: 'Customer notified' },
    { id: 'done', label: 'Picked up', owner: 'Complete', hint: 'Closed out' }
  ];
  const ROLES = ['Front desk', 'Art dept', 'Screen Print', 'DTF', 'Embroidery', 'Vinyl', 'Owner'];
  const HAT_C = 2 * Math.PI * 3.7; // crown circumference in inches (≈23.25")

  /* Print areas: surface, center (inches from garment center; viewer's view), default width, max W×H */
  const ZONES = {
    tee: [
      { id: 'lc', label: 'Left chest', surface: 'front', x: 4.6, y: 7.4, w: 3.5, max: [5, 5] },
      { id: 'rc', label: 'Right chest', surface: 'front', x: -4.6, y: 7.4, w: 3.5, max: [5, 5] },
      { id: 'ff', label: 'Full front', surface: 'front', x: 0, y: 3.5, w: 11, max: [12, 14] },
      { id: 'ls', label: 'Left sleeve', surface: 'front', x: 13.6, y: 7.1, w: 2.4, max: [3.5, 3.5] },
      { id: 'rs', label: 'Right sleeve', surface: 'front', x: -13.6, y: 7.1, w: 2.4, max: [3.5, 3.5] },
      { id: 'fb', label: 'Full back', surface: 'back', x: 0, y: 1.5, w: 12, max: [14, 16] },
      { id: 'yk', label: 'Back yoke', surface: 'back', x: 0, y: 11.2, w: 3.5, max: [5, 3] }
    ],
    polo: [
      { id: 'lc', label: 'Left chest', surface: 'front', x: 4.8, y: 7.6, w: 3.5, max: [4.5, 4.5] },
      { id: 'rc', label: 'Right chest', surface: 'front', x: -4.8, y: 7.6, w: 3.5, max: [4.5, 4.5] },
      { id: 'ls', label: 'Left sleeve', surface: 'front', x: 13.4, y: 7.0, w: 2.4, max: [3, 3] },
      { id: 'rs', label: 'Right sleeve', surface: 'front', x: -13.4, y: 7.0, w: 2.4, max: [3, 3] },
      { id: 'fb', label: 'Full back', surface: 'back', x: 0, y: 1.5, w: 12, max: [14, 16] },
      { id: 'yk', label: 'Back yoke', surface: 'back', x: 0, y: 11.2, w: 3.5, max: [5, 3] }
    ],
    hoodie: [
      { id: 'lc', label: 'Left chest', surface: 'front', x: 4.8, y: 7.6, w: 3.5, max: [5, 5] },
      { id: 'ff', label: 'Full front', surface: 'front', x: 0, y: 4.2, w: 10.5, max: [12, 9] },
      { id: 'fb', label: 'Full back', surface: 'back', x: 0, y: -3, w: 11, max: [13, 10.5] },
      { id: 'ls', label: 'Left sleeve', surface: 'front', x: 15.6, y: -4, w: 2.4, max: [3, 10] }
    ],
    shorts: [
      { id: 'll', label: 'Left leg (bottom)', surface: 'front', x: 6.2, y: -6.2, w: 3.5, max: [5, 5] },
      { id: 'rl', label: 'Right leg (bottom)', surface: 'front', x: -6.2, y: -6.2, w: 3.5, max: [5, 5] },
      { id: 'lh', label: 'Left hip', surface: 'front', x: 5.4, y: 4.6, w: 3, max: [4, 4] },
      { id: 'bl', label: 'Back left leg', surface: 'back', x: -6.2, y: -6.2, w: 3.5, max: [5, 5] },
      { id: 'bw', label: 'Back waistband', surface: 'back', x: 0, y: 6.4, w: 5, max: [8, 2.5] }
    ],
    hat: [
      { id: 'fc', label: 'Front center', surface: 'crown', x: 0, y: 2.7, w: 4, max: [4.5, 2.5] },
      { id: 'ls', label: 'Left side', surface: 'crown', x: 5.6, y: 1.9, w: 2, max: [2.5, 2] },
      { id: 'rs', label: 'Right side', surface: 'crown', x: -5.6, y: 1.9, w: 2, max: [2.5, 2] },
      { id: 'ba', label: 'Back arch', surface: 'crown', x: HAT_C / 2, y: 2.35, w: 3.6, max: [4, 1.5] }
    ]
  };

  /* ---------- Database ---------- */
  let db = null;
  const S = { CATALOG, COLORS, FABRICS, METHODS, DEPTS, STAGES, ROLES, ZONES, HAT_C };

  S.ready = async function () {
    if (db) return db;
    db = Adapter.read();
    if (!db || !db.jobs) {
      await global.Art.fontsReady;
      db = global.Seed.build();
      S.save();
    }
    return db;
  };
  S.save = function () {
    const ok = Adapter.write(db);
    if (!ok && global.UI) global.UI.toast('This browser blocked saving. Changes last until you close the page.', 'bad');
    return ok;
  };
  S.reset = function () { Adapter.clear(); db = null; };
  S.db = () => db;
  S.jobs = () => db.jobs.slice();
  S.job = (id) => db.jobs.find(j => j.id === id) || null;
  S.uid = (p = 'x') => p + Math.random().toString(36).slice(2, 8);
  S.nextId = function () {
    const n = Math.max(1035, ...db.jobs.map(j => parseInt(j.id.split('-')[1], 10) || 0)) + 1;
    return 'BE-' + n;
  };
  S.putJob = function (job) {
    job.updated = Date.now();
    const i = db.jobs.findIndex(j => j.id === job.id);
    if (i >= 0) db.jobs[i] = job; else db.jobs.unshift(job);
    return S.save();
  };
  S.asset = (id) => db.assets[id] || null;
  S.addAsset = function (src, w, h, name, kind = 'art') {
    const id = S.uid('a_');
    db.assets[id] = { id, src, w, h, name: name || 'artwork', kind, added: Date.now() };
    S.save();
    return id;
  };

  S.role = function () { try { return localStorage.getItem(ROLE_KEY) || 'Front desk'; } catch (e) { return 'Front desk'; } };
  S.setRole = function (r) { try { localStorage.setItem(ROLE_KEY, r); } catch (e) {} };

  S.log = function (job, action, note, who) {
    job.history = job.history || [];
    job.history.push({ at: Date.now(), who: who || S.role(), action, note: note || '' });
  };

  S.blankItem = function (garment = 'tee') {
    const c = CATALOG[garment];
    const sizes = {}; c.sizes.forEach(s => sizes[s] = '');
    return { id: S.uid('i'), garment, style: '', colorName: '', color: '#f4f4f1', color2: '', fabric: '', sizes, elements: [], price: '', snaps: null, artMockups: [] };
  };
  S.newJob = function () {
    const job = {
      id: S.nextId(), stage: 'intake', created: Date.now(), updated: Date.now(), version: 1,
      customer: { name: '', org: '', phone: '', email: '', source: '', contactPref: '' },
      order: { due: '', rush: '', fulfillment: '', deposit: '', terms: '', po: '', approver: '', notes: '' },
      items: [S.blankItem('tee')],
      checklist: {}, approval: null, production: {}, qc: {}, history: []
    };
    S.log(job, 'Created work order');
    return job;
  };

  /* ---------- Element geometry ---------- */
  S.zone = (garment, zid) => (ZONES[garment] || []).find(z => z.id === zid) || null;
  S.elBox = function (el) {
    if (el.type === 'text') {
      const r = global.Art.renderText(el, 40);
      return { w: r.wIn, h: r.hIn };
    }
    const a = S.asset(el.assetId);
    const ratio = a ? a.h / a.w : 1;
    return { w: el.w, h: el.w * ratio };
  };
  S.round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
  S.qty = (item) => Object.values(item.sizes).reduce((a, b) => a + (parseInt(b, 10) || 0), 0);
  S.jobQty = (job) => job.items.reduce((a, it) => a + S.qty(it), 0);
  S.stage = (id) => STAGES.find(s => s.id === id);
  S.stageIndex = (id) => STAGES.findIndex(s => s.id === id);
  S.stitches = function (el) {
    const b = S.elBox(el);
    const fill = el.type === 'text' ? 0.45 : 0.62;
    const mult = (el.printType || '').includes('puff') ? 1.5 : 1;
    return Math.round(b.w * b.h * fill * 2000 * mult / 100) * 100;
  };
  S.screens = (el) => (parseInt(el.colorCount, 10) || 0) + (el.underbase === 'Yes' ? 1 : 0);
  S.isDark = (hex) => global.Art.lum(hex) < 0.45;

  /* ---------- Pricing (sample shop pricing for the demo) ---------- */
  const TAX = 0.0825;
  S.decoPrice = function (el) {
    const n = parseInt(el.colorCount, 10) || 1;
    const b = S.elBox(el); const area = b.w * b.h;
    switch (el.method) {
      case 'screen': return 1.75 + 0.45 * (n - 1) + (el.printType && /puff|density|metallic|glitter|glow/i.test(el.printType) ? 0.75 : 0);
      case 'dtf': return area <= 16 ? 3.25 : area <= 80 ? 5.5 : 7.75;
      case 'embroidery': return 5 + Math.max(0, (S.stitches(el) - 7000) / 1000) * 0.75;
      case 'vinyl': return 4 + 0.5 * (n - 1);
      default: return 0;
    }
  };
  S.unitPrice = function (item) {
    if (item.price !== '' && item.price != null && !isNaN(parseFloat(item.price))) return parseFloat(item.price);
    const base = CATALOG[item.garment].price;
    return S.round(base + item.elements.reduce((a, el) => a + S.decoPrice(el), 0));
  };
  S.totals = function (job) {
    const lines = [];
    let sub = 0;
    job.items.forEach(item => {
      const q = S.qty(item); const unit = S.unitPrice(item);
      const up = CATALOG[item.garment].upcharge || {};
      let upTotal = 0;
      Object.entries(item.sizes).forEach(([s, v]) => { upTotal += (up[s] || 0) * (parseInt(v, 10) || 0); });
      const amt = q * unit + upTotal;
      lines.push({ kind: 'item', item, label: `${CATALOG[item.garment].label} · ${item.style || 'style TBD'} · ${item.colorName || 'color TBD'}`, qty: q, unit, amount: amt, upTotal });
      sub += amt;
    });
    const setups = [];
    job.items.forEach(item => item.elements.forEach(el => {
      const z = S.zone(item.garment, el.zone);
      if (el.method === 'screen') setups.push({ label: `Screen setup · ${z ? z.label : 'print'} · ${S.screens(el)} screen${S.screens(el) === 1 ? '' : 's'}`, amount: 18 * Math.max(1, S.screens(el)) });
      if (el.method === 'embroidery') setups.push({ label: `Digitizing · ${z ? z.label : 'logo'} · ~${S.stitches(el).toLocaleString()} stitches`, amount: 40 });
    }));
    const setupTotal = setups.reduce((a, s) => a + s.amount, 0);
    const pieces = S.jobQty(job);
    const brk = pieces >= 72 ? 0.10 : pieces >= 24 ? 0.05 : 0;
    const discount = S.round(sub * brk);
    const taxable = sub - discount + setupTotal;
    const tax = S.round(taxable * TAX);
    const total = S.round(taxable + tax);
    const deposit = S.round(total / 2);
    return { lines, setups, sub: S.round(sub), setupTotal, discount, brk, tax, total, deposit, pieces, taxRate: TAX };
  };
  S.money = (n) => '$' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /* ---------- Required fields ---------- */
  const filled = (v) => v !== undefined && v !== null && String(v).trim() !== '';
  S.validate = function (job) {
    const miss = []; let total = 0;
    const req = (val, key, label, section) => { total++; if (!filled(val)) miss.push({ key, label, section }); };
    const c = job.customer, o = job.order;
    req(c.name, 'customer.name', 'Customer name', 'Customer');
    req(c.org, 'customer.org', 'Business / team (or N/A)', 'Customer');
    req(c.phone, 'customer.phone', 'Phone', 'Customer');
    req(c.email, 'customer.email', 'Email (or N/A)', 'Customer');
    req(c.source, 'customer.source', 'How the order came in', 'Customer');
    req(c.contactPref, 'customer.contactPref', 'Send proof by', 'Customer');
    req(o.due, 'order.due', 'Due date', 'Order');
    req(o.rush, 'order.rush', 'Rush order', 'Order');
    req(o.fulfillment, 'order.fulfillment', 'Pickup / delivery', 'Order');
    req(o.terms, 'order.terms', 'Payment terms', 'Order');
    req(o.deposit, 'order.deposit', 'Deposit status', 'Order');
    req(o.po, 'order.po', 'PO number (or N/A)', 'Order');
    req(o.approver, 'order.approver', 'Who approves the proof', 'Order');
    req(o.notes, 'order.notes', 'Order notes (or N/A)', 'Order');
    job.items.forEach((it, i) => {
      const sec = `Item ${i + 1}`; const p = `items.${i}.`;
      req(it.style, p + 'style', 'Brand / style #', sec);
      req(it.colorName, p + 'colorName', 'Garment color', sec);
      req(it.fabric, p + 'fabric', 'Fabric content', sec);
      CATALOG[it.garment].sizes.forEach(s => req(it.sizes[s], p + 'sizes.' + s, `Size ${s} quantity (0 if none)`, sec));
      total++; if (S.qty(it) < 1) miss.push({ key: p + 'qty', label: 'At least 1 piece', section: sec });
      total++; if (!it.elements.length) miss.push({ key: p + 'elements', label: 'At least one print location', section: sec });
      it.elements.forEach((el, k) => {
        const z = S.zone(it.garment, el.zone);
        const ls = `${sec} · ${z ? z.label : 'Location ' + (k + 1)}`; const q = `${p}elements.${k}.`;
        req(el.method, q + 'method', 'Decoration method', ls);
        req(el.printType, q + 'printType', 'Print / stitch type', ls);
        req(el.colorCount, q + 'colorCount', 'Number of ink / thread colors', ls);
        req(el.colors, q + 'colors', 'Ink / thread colors (PMS or thread #)', ls);
        req(el.underbase, q + 'underbase', 'White underbase (or N/A)', ls);
        req(el.placement, q + 'placement', 'Placement measurement', ls);
        req(el.notes, q + 'notes', 'Location notes (or N/A)', ls);
      });
    });
    const CHECKS = S.CHECKS;
    CHECKS.forEach(ch => { total++; if (!job.checklist[ch.id]) miss.push({ key: 'check.' + ch.id, label: ch.label, section: 'Confirmed with customer' }); });
    return { miss, total, done: total - miss.length, pct: Math.round(100 * (total - miss.length) / total) };
  };
  S.CHECKS = [
    { id: 'sizes', label: 'Size breakdown read back to customer' },
    { id: 'garment', label: 'Garment style and color confirmed' },
    { id: 'colors', label: 'Ink / thread colors confirmed' },
    { id: 'placement', label: 'Placement and print sizes confirmed' },
    { id: 'spelling', label: 'Names, numbers and spelling checked' },
    { id: 'art', label: 'Artwork is print-ready or art fee explained' },
    { id: 'price', label: 'Quote, deposit and due date agreed' }
  ];
  S.proofIssues = function (job) {
    const out = [];
    job.items.forEach((it, i) => { if (!it.snaps || !it.snaps.front) out.push(`Item ${i + 1}: save the 3D mockup in the studio`); });
    return out;
  };

  /* ---------- Production tasks ---------- */
  S.tasks = function (job) {
    const t = [];
    job.items.forEach((it, i) => it.elements.forEach(el => {
      const m = METHODS[el.method]; if (!m) return;
      const id = it.id + ':' + el.id;
      t.push({ id, job, item: it, itemIndex: i, el, dept: m.dept, status: (job.production || {})[id] || 'todo' });
    }));
    return t;
  };
  S.depts = (job) => [...new Set(S.tasks(job).map(t => t.dept))];

  S.move = function (job, stage, note, who) {
    const from = S.stage(job.stage).label; const to = S.stage(stage).label;
    job.stage = stage;
    S.log(job, `${from} → ${to}`, note, who);
    S.putJob(job);
  };
  S.overdue = function (job) {
    if (!job.order.due || ['done', 'ready'].includes(job.stage)) return false;
    return new Date(job.order.due + 'T23:59:59') < new Date();
  };
  S.daysLeft = function (job) {
    if (!job.order.due) return null;
    const d = new Date(job.order.due + 'T12:00:00'); const n = new Date(); n.setHours(12, 0, 0, 0);
    return Math.round((d - n) / 86400000);
  };

  global.Store = S;
})(window);
