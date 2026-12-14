/* Sample jobs for the demo. All customers and brands are fictional. */
(function (global) {
  'use strict';
  const day = 86400000;
  const iso = (offset) => { const d = new Date(Date.now() + offset * day); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const ago = (days, hours = 0) => Date.now() - days * day - hours * 3600000;

  function build() {
    const S = global.Store, A = global.Art;
    const db = { jobs: [], assets: {}, created: Date.now() };
    const asset = (canvas, name) => {
      const r = A.toDataURL(canvas, 900);
      const id = 'a_' + name.replace(/\W+/g, '').toLowerCase();
      db.assets[id] = { id, src: r.src, w: r.w, h: r.h, name: name + '.png', kind: 'art', added: Date.now() };
      return id;
    };
    const star = asset(A.samples.star(), 'all-stars-star');
    const roof = asset(A.samples.roofing(), 'cardinal-roofing-logo');
    const soccer = asset(A.samples.soccer(), 'southpoint-fc-crest');
    const bake = asset(A.samples.bakery(), 'oak-ember-logo');
    const fivek = asset(A.samples.fiveK(), 'riverbend-5k');
    const dental = asset(A.samples.dental(), 'lone-oak-dental');
    const taco = asset(A.samples.taco(), 'salsa-verde-logo');
    const hoops = asset(A.samples.hoops(), 'westside-hoops');

    let n = 0;
    const uid = (p) => p + (++n).toString(36) + Math.random().toString(36).slice(2, 5);
    const ZONES = S.ZONES;
    const el = (garment, zone, o) => {
      const z = ZONES[garment].find(q => q.id === zone);
      return Object.assign({ id: uid('e'), type: 'image', zone, surface: z.surface, x: z.x, y: z.y, w: z.w, rot: 0,
        method: '', printType: '', colorCount: '', colors: '', underbase: '', placement: '', notes: 'N/A' }, o);
    };
    const sizes = (garment, map) => {
      const s = {}; S.CATALOG[garment].sizes.forEach(k => s[k] = map[k] ?? 0); return s;
    };
    const item = (garment, o) => Object.assign({ id: uid('i'), garment, style: '', colorName: '', color: '#f4f4f1', color2: '', fabric: '', sizes: sizes(garment, {}), elements: [], price: '', snaps: null, artMockups: [] }, o);
    const allChecks = () => { const c = {}; S.CHECKS.forEach(k => c[k.id] = true); return c; };
    const hist = (rows) => rows.map(([d, h, who, action, note]) => ({ at: ago(d, h), who, action, note: note || '' }));
    const cust = (name, org, phone, email, source, contactPref) => ({ name, org, phone, email, source, contactPref });
    const order = (due, o = {}) => Object.assign({ due: iso(due), rush: 'No', fulfillment: 'Pickup', terms: '50% deposit, balance at pickup', deposit: 'Received', po: 'N/A', approver: '', notes: 'N/A' }, o);

    const GOLD = '#F4C430', RED = '#C8102E';
    const jobs = [];

    /* Hero job: the All Stars order */
    jobs.push({
      id: 'BE-1048', stage: 'art', created: ago(1, 3), updated: ago(0, 2), version: 1,
      customer: cust('Darnell Price', 'All Stars Rec League', '(210) 555-0148', 'coach.price@example.com', 'Walk-in', 'Text + email'),
      order: order(9, { approver: 'Darnell Price', notes: 'Team colors are gold and red on black. Coach picks up.' }),
      items: [
        item('tee', { style: 'Gildan 64000 Softstyle', colorName: 'Black', color: '#1b1c1f', fabric: '100% cotton',
          sizes: sizes('tee', { S: 5, M: 5, L: 5, XL: 5 }),
          elements: [
            el('tee', 'lc', { assetId: star, w: 3.5, method: 'dtf', printType: 'Standard DTF', colorCount: 3, colors: 'Gold PMS 123 C, Red PMS 186 C, White', underbase: 'N/A', placement: '3" below collar seam, centered on left chest' }),
            el('tee', 'fb', { assetId: star, w: 11.5, method: 'screen', printType: 'Plastisol (standard)', colorCount: 3, colors: 'Gold PMS 123 C, Red PMS 186 C, White', underbase: 'Yes', placement: '4" below back collar seam, centered', notes: 'Gold on 156 mesh' })
          ] }),
        item('shorts', { style: 'Badger 4107 Mesh', colorName: 'Black', color: '#1b1c1f', fabric: 'Poly mesh',
          sizes: sizes('shorts', { S: 5, M: 5, L: 5, XL: 5 }),
          elements: [
            el('shorts', 'll', { assetId: star, w: 3.2, method: 'dtf', printType: 'Standard DTF', colorCount: 3, colors: 'Gold PMS 123 C, Red PMS 186 C, White', underbase: 'N/A', placement: '2" above hem, centered on left leg' }),
            el('shorts', 'rl', { type: 'text', text: 'ALL STARS', font: 'collegiate', size: 0.62, arc: 38, fill: GOLD, outline: RED, outlineW: 0.07, method: 'dtf', printType: 'Standard DTF', colorCount: 2, colors: 'Gold PMS 123 C, Red PMS 186 C outline', underbase: 'N/A', placement: '2" above hem, centered on right leg, arched up' })
          ] }),
        item('hat', { style: 'Richardson 112 Trucker', colorName: 'Black / White mesh', color: '#1b1c1f', color2: '#f4f4f1', fabric: 'Cotton/poly front, poly mesh back',
          sizes: sizes('hat', { OSFA: 10 }),
          elements: [
            el('hat', 'fc', { assetId: star, w: 2.4, method: 'embroidery', printType: '3D puff embroidery', colorCount: 3, colors: 'Madeira 1024 gold, 1147 red, 1001 white', underbase: 'N/A', placement: 'Centered on front panels, 0.75" above brim' }),
            el('hat', 'ba', { type: 'text', text: 'ALL STARS', font: 'collegiate', size: 0.42, arc: 34, fill: GOLD, outline: 'none', outlineW: 0, method: 'embroidery', printType: 'Flat embroidery', colorCount: 1, colors: 'Madeira 1024 gold', underbase: 'N/A', placement: 'Arched over the back opening, 0.5" above strap' })
          ] })
      ],
      checklist: allChecks(), approval: null, production: {}, qc: {},
      history: hist([[1, 3, 'Front desk', 'Created work order', 'Walk-in. Coach brought a sketch of the star.'], [1, 2, 'Front desk', 'Intake → Art', 'All required fields complete'], [0, 5, 'Art dept', 'Started mockups', '']])
    });

    jobs.push({
      id: 'BE-1041', stage: 'production', created: ago(8), updated: ago(1), version: 2,
      customer: cust('Elena Ruiz', 'Cardinal Roofing Co.', '(210) 555-0123', 'office@cardinalroofing.example', 'Email', 'Email'),
      order: order(3, { approver: 'Elena Ruiz', po: 'CR-2291', terms: 'Net 15' }),
      items: [item('polo', { style: 'Port Authority K500', colorName: 'Navy', color: '#1f2a44', fabric: '50/50 cotton/poly',
        sizes: sizes('polo', { S: 2, M: 8, L: 10, XL: 6, '2XL': 4 }),
        elements: [el('polo', 'lc', { assetId: roof, w: 3.25, method: 'embroidery', printType: 'Flat embroidery', colorCount: 3, colors: 'Madeira 1147 red, 1001 white, 1043 navy', underbase: 'N/A', placement: '7" down from shoulder seam, 4" from placket' })] })],
      checklist: allChecks(), approval: { status: 'approved', by: 'Elena Ruiz', initials: 'ER', at: ago(4), version: 2 },
      production: {}, qc: {},
      history: hist([[8, 0, 'Front desk', 'Created work order', 'From email thread'], [7, 0, 'Front desk', 'Intake → Art'], [6, 0, 'Art dept', 'Art → Proof sent'], [5, 0, 'Customer', 'Requested changes', 'Logo a little smaller please'], [5, 0, 'Art dept', 'Proof sent (v2)'], [4, 0, 'Customer', 'Approved proof v2', 'ER'], [2, 0, 'Front desk', 'Approved → Production', 'Deposit received']])
    });
    jobs[1].production[jobs[1].items[0].id + ':' + jobs[1].items[0].elements[0].id] = 'running';

    jobs.push({
      id: 'BE-1043', stage: 'approved', created: ago(6), updated: ago(1), version: 1,
      customer: cust('Tasha Nguyen', 'Southpoint United FC', '(210) 555-0177', 'tasha@southpointfc.example', 'Phone', 'Text + email'),
      order: order(6, { approver: 'Tasha Nguyen', deposit: 'Not yet' }),
      items: [item('tee', { style: 'Next Level 3600', colorName: 'Kelly', color: '#1f8a4c', fabric: '100% cotton',
        sizes: sizes('tee', { XS: 6, S: 10, M: 8, L: 6, XL: 2 }),
        elements: [
          el('tee', 'ff', { assetId: soccer, w: 9, method: 'screen', printType: 'Plastisol (standard)', colorCount: 3, colors: 'White, Black, PMS 3425 C', underbase: 'Yes', placement: '3.5" below collar, centered' }),
          el('tee', 'fb', { type: 'text', text: 'SOUTHPOINT', font: 'block', size: 1.6, arc: 22, fill: '#ffffff', outline: 'none', outlineW: 0, method: 'screen', printType: 'Plastisol (standard)', colorCount: 1, colors: 'White', underbase: 'N/A', placement: '3" below back collar, centered' })
        ] })],
      checklist: allChecks(), approval: { status: 'approved', by: 'Tasha Nguyen', initials: 'TN', at: ago(1), version: 1 },
      production: {}, qc: {},
      history: hist([[6, 0, 'Front desk', 'Created work order'], [5, 0, 'Front desk', 'Intake → Art'], [3, 0, 'Art dept', 'Art → Proof sent'], [1, 0, 'Customer', 'Approved proof v1', 'TN']])
    });

    jobs.push({
      id: 'BE-1044', stage: 'proof', created: ago(4), updated: ago(0, 20), version: 1,
      customer: cust('Priya Shah', 'Oak & Ember Bakehouse', '(210) 555-0109', 'priya@oakember.example', 'Website quote', 'Email'),
      order: order(12, { approver: 'Priya Shah' }),
      items: [item('hoodie', { style: 'Independent SS4500', colorName: 'Sand', color: '#d8c7a6', fabric: 'Cotton/poly fleece',
        sizes: sizes('hoodie', { S: 3, M: 4, L: 4, XL: 1 }),
        elements: [el('hoodie', 'ff', { assetId: bake, w: 10, method: 'dtf', printType: 'Standard DTF', colorCount: 2, colors: 'Brown PMS 7568 C, Cream', underbase: 'N/A', placement: '4" below collar, centered above pocket' })] })],
      checklist: allChecks(), approval: null, production: {}, qc: {},
      history: hist([[4, 0, 'Front desk', 'Created work order', 'Quote request from website'], [3, 0, 'Front desk', 'Intake → Art'], [0, 20, 'Art dept', 'Art → Proof sent']])
    });

    jobs.push({
      id: 'BE-1049', stage: 'intake', created: ago(0, 1), updated: ago(0, 1), version: 1,
      customer: cust('Kevin Morales', 'Riverbend Fun Run', '(210) 555-0192', '', 'Phone', ''),
      order: { due: iso(18), rush: 'No', fulfillment: '', terms: '', deposit: '', po: '', approver: '', notes: '' },
      items: [item('tee', { style: 'Gildan 64000 Softstyle', colorName: 'White', color: '#f4f4f1', fabric: '',
        sizes: { XS: '', S: 20, M: 40, L: 50, XL: 30, '2XL': '', '3XL': '' },
        elements: [el('tee', 'ff', { assetId: fivek, w: 10, method: 'screen', printType: '', colorCount: 3, colors: '', underbase: '', placement: '', notes: '' })] })],
      checklist: { sizes: true }, approval: null, production: {}, qc: {},
      history: hist([[0, 1, 'Front desk', 'Created work order', 'Phone call, still need sizes for XS, 2XL, 3XL']])
    });

    jobs.push({
      id: 'BE-1039', stage: 'qc', created: ago(11), updated: ago(0, 3), version: 1,
      customer: cust('Dr. Alan Brooks', 'Lone Oak Dental', '(210) 555-0131', 'frontdesk@loneoakdental.example', 'Phone', 'Email'),
      order: order(1, { approver: 'Alan Brooks' }),
      items: [item('hat', { style: 'Flexfit 6277', colorName: 'Light Blue', color: '#9fc3e6', fabric: 'Cotton twill',
        sizes: sizes('hat', { OSFA: 18 }),
        elements: [el('hat', 'fc', { assetId: dental, w: 2.4, method: 'embroidery', printType: 'Flat embroidery', colorCount: 2, colors: 'Madeira 1076 blue, 1043 navy', underbase: 'N/A', placement: 'Centered, 0.75" above brim' })] })],
      checklist: allChecks(), approval: { status: 'approved', by: 'Alan Brooks', initials: 'AB', at: ago(7), version: 1 }, qc: {},
      production: {},
      history: hist([[11, 0, 'Front desk', 'Created work order'], [10, 0, 'Front desk', 'Intake → Art'], [9, 0, 'Art dept', 'Art → Proof sent'], [7, 0, 'Customer', 'Approved proof v1', 'AB'], [6, 0, 'Front desk', 'Approved → Production'], [0, 3, 'Embroidery', 'Production → Quality check', 'All 18 stitched']])
    });
    jobs[5].production[jobs[5].items[0].id + ':' + jobs[5].items[0].elements[0].id] = 'done';

    jobs.push({
      id: 'BE-1036', stage: 'ready', created: ago(14), updated: ago(1), version: 1,
      customer: cust('Rosa Delgado', 'Salsa Verde Taquería', '(210) 555-0164', 'rosa@salsaverde.example', 'Walk-in', 'Text'),
      order: order(0, { approver: 'Rosa Delgado' }),
      items: [item('tee', { style: 'Comfort Colors 1717', colorName: 'Sand', color: '#d8c7a6', fabric: '100% cotton',
        sizes: sizes('tee', { S: 4, M: 6, L: 6, XL: 4 }),
        elements: [el('tee', 'lc', { assetId: taco, w: 3.75, method: 'screen', printType: 'Water-based (soft hand)', colorCount: 2, colors: 'PMS 7735 C green, PMS 7578 C orange', underbase: 'No', placement: '3" below collar, left chest' })] })],
      checklist: allChecks(), approval: { status: 'approved', by: 'Rosa Delgado', initials: 'RD', at: ago(10), version: 1 }, qc: {},
      production: {},
      history: hist([[14, 0, 'Front desk', 'Created work order'], [12, 0, 'Art dept', 'Art → Proof sent'], [10, 0, 'Customer', 'Approved proof v1', 'RD'], [9, 0, 'Front desk', 'Approved → Production'], [3, 0, 'Screen Print', 'Production → Quality check'], [1, 0, 'Front desk', 'Quality check → Ready for pickup', 'Counted 20/20. Texted Rosa.']])
    });
    jobs[6].production[jobs[6].items[0].id + ':' + jobs[6].items[0].elements[0].id] = 'done';

    jobs.push({
      id: 'BE-1046', stage: 'production', created: ago(9), updated: ago(2), version: 1,
      customer: cust('Coach Will Harris', 'Westside Hoops Academy', '(210) 555-0185', 'will@westsidehoops.example', 'Email', 'Email'),
      order: order(-1, { approver: 'Will Harris', rush: 'Yes', notes: 'Tournament Saturday' }),
      items: [item('shorts', { style: 'Augusta 1420 Mesh', colorName: 'Royal', color: '#2b4fb3', fabric: 'Poly mesh',
        sizes: sizes('shorts', { S: 4, M: 6, L: 4, XL: 2 }),
        elements: [
          el('shorts', 'll', { assetId: hoops, w: 3.5, method: 'vinyl', printType: 'Standard HTV', colorCount: 2, colors: 'Siser orange, black', underbase: 'N/A', placement: '2" above hem, left leg' }),
          el('shorts', 'bw', { type: 'text', text: 'WESTSIDE', font: 'block', size: 0.9, arc: 0, fill: '#ffffff', outline: 'none', outlineW: 0, method: 'vinyl', printType: 'Standard HTV', colorCount: 1, colors: 'Siser white', underbase: 'N/A', placement: 'Centered 1" below back waistband' })
        ] })],
      checklist: allChecks(), approval: { status: 'approved', by: 'Will Harris', initials: 'WH', at: ago(5), version: 1 }, qc: {},
      production: {},
      history: hist([[9, 0, 'Front desk', 'Created work order', 'Rush: tournament'], [8, 0, 'Art dept', 'Art → Proof sent'], [5, 0, 'Customer', 'Approved proof v1', 'WH'], [2, 0, 'Front desk', 'Approved → Production']])
    });
    jobs[7].production[jobs[7].items[0].id + ':' + jobs[7].items[0].elements[0].id] = 'done';

    db.jobs = jobs;
    return db;
  }
  global.Seed = { build };
})(window);
