/* Stitchboard 3D mockup engine (Three.js r147).
   Garments are sculpted meshes (models/*.bin) modelled in inches, so print sizes on the ticket match the mockup.
   Prints are drawn on canvases and wrapped onto the garment surface: shirts/shorts use "front" and "back",
   hats use "crown". */
(function (global) {
  'use strict';
  const T = global.THREE;
  const S = global.Store, A = global.Art;
  const HAT_R = 3.7;
  const HAT_H = HAT_R * Math.PI / 2;      // crown arc height from band to button (≈5.8")
  const HAT_C = 2 * Math.PI * HAT_R;      // crown circumference
  const HAT_U0 = 0.375;                   // canvas u at the front center (seam sits behind the wearer's right ear)

  const MODELS = {
    tee: { file: 'tee', frame: { y: 0, dist: 82 }, floor: -18.2, print: { minX: -18, maxX: 18, minY: -16, maxY: 16.5 } },
    polo: { file: 'polo', frame: { y: 0.2, dist: 82 }, floor: -18.2, print: { minX: -18, maxX: 18, minY: -16, maxY: 16.5 } },
    hoodie: { file: 'hoodie', frame: { y: 3.6, dist: 96 }, floor: -18.6, print: { minX: -20, maxX: 20, minY: -16.5, maxY: 24 } },
    shorts: { file: 'shorts', frame: { y: -0.4, dist: 62 }, floor: -13.4, print: { minX: -13, maxX: 13, minY: -12, maxY: 11 } },
    hat: { file: 'hat', frame: { y: 1.5, dist: 27, z: 1.2 }, floor: -1.9, hat: true }
  };
  const cache = {};
  function loadModel(name) {
    if (cache[name]) return cache[name];
    const file = MODELS[name].file;
    const viaScript = () => new Promise((res, rej) => {
      const done = () => { const b64 = (global.SB_MODELS || {})[file]; if (!b64) return rej(new Error('model ' + name)); const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); res(u.buffer); };
      if ((global.SB_MODELS || {})[file]) return done();
      const s = document.createElement('script'); s.src = 'models/' + file + '.glb.js'; s.onload = done; s.onerror = () => rej(new Error('model ' + name)); document.head.append(s);
    });
    cache[name] = fetch('models/' + file + '.glb').then(r => { if (!r.ok) throw new Error('no glb'); return r.arrayBuffer(); })
      .then(b => { if (new DataView(b).getUint32(0, true) !== 0x46546C67) throw new Error('not glb'); return b; })
      .catch(viaScript).then(parseModel);
    return cache[name];
  }
  /* Garments ship as glTF binary (KHR_mesh_quantization): uint16 positions dequantized by the node transform,
     int8 normals, and a custom _PART_AO attribute (part id, baked ambient occlusion). */
  function parseModel(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a glb');
    const jl = dv.getUint32(12, true);
    const gl = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
    const bo = 20 + jl + 8;
    const V = gl.bufferViews, Acc = gl.accessors, prim = gl.meshes[0].primitives[0], node = gl.nodes[0];
    const view = (ai, Type, comps) => { const a = Acc[ai], v = V[a.bufferView]; return new Type(buf, bo + v.byteOffset, v.byteLength / Type.BYTES_PER_ELEMENT); };
    const nv = Acc[prim.attributes.POSITION].count, nf = Acc[prim.indices].count / 3;
    const q = view(prim.attributes.POSITION, Uint16Array);
    const nq = view(prim.attributes.NORMAL, Int8Array);
    const pa = view(prim.attributes._PART_AO, Uint8Array);
    const idx = Acc[prim.indices].componentType === 5125 ? view(prim.indices, Uint32Array) : view(prim.indices, Uint16Array);
    const hdr = { lo: node.translation, sc: node.scale.map(x => x * 65535) };
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), part = new Uint8Array(nv), ao = new Float32Array(nv);
    for (let i = 0; i < nv; i++) {
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = hdr.lo[k] + q[i * 4 + k] / 65535 * hdr.sc[k];
        nor[i * 3 + k] = nq[i * 4 + k] / 127;
      }
      part[i] = pa[i * 4]; ao[i] = pa[i * 4 + 1] / 255;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.normalizeNormals();
    g.setIndex(new T.BufferAttribute(new Uint32Array(idx.subarray(0, nf * 3)), 1));
    const uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) { uv[i * 2] = (pos[i * 3] + pos[i * 3 + 2] * 0.7) / 2.2; uv[i * 2 + 1] = pos[i * 3 + 1] / 2.2; }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    return { geo: g, part, ao, nv, nf, idx: g.index.array };
  }

  /* ---------- Shared textures ---------- */
  let knitTex = null, meshTex = null, shadowTex = null;
  function knit() {
    if (knitTex) return knitTex;
    const c = A.mk(256, 256), x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
    for (let col = 0; col < 32; col++) for (let row = 0; row < 48; row++) {
      const px = col * 8, py = row * 5.34;
      x.fillStyle = `rgba(255,255,255,${0.16 + Math.random() * 0.08})`;
      x.beginPath(); x.ellipse(px + 2.2, py + 2.6, 1.5, 2.5, 0.5, 0, 7); x.fill();
      x.beginPath(); x.ellipse(px + 5.8, py + 2.6, 1.5, 2.5, -0.5, 0, 7); x.fill();
    }
    knitTex = new T.CanvasTexture(c); knitTex.wrapS = knitTex.wrapT = T.RepeatWrapping;
    return knitTex;
  }
  function meshPattern() {
    if (meshTex) return meshTex;
    const c = A.mk(128, 128), x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#000000';
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 16 + (j % 2) * 8, j * 14, 4.4, 0, 7); x.fill(); }
    meshTex = new T.CanvasTexture(c); meshTex.wrapS = meshTex.wrapT = T.RepeatWrapping;
    return meshTex;
  }
  function shadowBlob() {
    if (shadowTex) return shadowTex;
    const c = A.mk(256, 256), x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(10,14,30,0.38)'); g.addColorStop(0.5, 'rgba(10,14,30,0.16)'); g.addColorStop(1, 'rgba(10,14,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    shadowTex = new T.CanvasTexture(c);
    return shadowTex;
  }
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear();

  /* paint vertex colors: garment color × baked ambient occlusion, by part */
  function paint(model, item, g) {
    const col = g.attributes.color.array, pos = g.attributes.position.array;
    const c1 = lin(item.color || '#eeeeee');
    const two = item.garment === 'hat' && item.color2 && item.color2 !== item.color;
    const c2 = lin(two ? item.color2 : (item.color || '#eeeeee'));
    const darkG = A.lum(item.color) < 0.45;
    const cord = item.garment === 'hoodie' ? lin(A.shade(item.color, darkG ? 0.08 : -0.06)) : lin(darkG ? '#ecebe6' : (item.garment === 'polo' ? '#3a3d45' : '#f4f3ee'));
    const metal = lin('#c9cbcf');
    const tmp = new T.Color();
    for (let i = 0; i < model.nv; i++) {
      const p = model.part[i];
      let c = c1, f = 1;
      const back = item.garment === 'hat' && pos[i * 3 + 2] < -0.25;
      if (p === 0) { c = back ? c2 : c1; }
      else if (p === 1) { f = 0.94; }
      else if (p === 2) { c = cord; }
      else if (p === 3) { c = back ? c2 : c1; f = item.garment === 'hat' ? 0.5 : 0.62; }
      else if (p === 6) { c = c2; f = 0.9; }
      else if (p === 7) { c = metal; }
      const ao = Math.pow(model.ao[i], 1.15);
      tmp.copy(c).multiplyScalar(f * (0.18 + 0.82 * ao));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    g.attributes.color.needsUpdate = true;
  }

  /* overlay geometry for one print surface: shares the garment's positions, has its own uv + faces */
  function overlayGeo(model, surface, garment) {
    const g = model.geo, pos = g.attributes.position.array, nor = g.attributes.normal.array, idx = model.idx;
    const nv = model.nv; const uv = new Float32Array(nv * 2);
    const pr = MODELS[garment].print;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (surface === 'crown') {
        const xn = x / 3.72, yn = y / 3.9, zn = z / 3.9;
        let th = Math.atan2(xn, zn); if (th < -0.75 * Math.PI) th += 2 * Math.PI;
        const r = Math.hypot(xn, yn, zn) || 1;
        const phi = Math.acos(Math.max(-1, Math.min(1, yn / r)));
        uv[i * 2] = (th + 0.75 * Math.PI) / (2 * Math.PI);
        uv[i * 2 + 1] = (Math.PI / 2 - phi) * HAT_R / HAT_H;
      } else {
        const sx = surface === 'front' ? x : -x;
        uv[i * 2] = (sx - pr.minX) / (pr.maxX - pr.minX);
        uv[i * 2 + 1] = (y - pr.minY) / (pr.maxY - pr.minY);
      }
    }
    const faces = [];
    for (let f = 0; f < idx.length; f += 3) {
      const a = idx[f], b = idx[f + 1], c = idx[f + 2];
      const pa = model.part[a], pb = model.part[b], pc = model.part[c];
      if (surface === 'crown') {
        if (pa !== 0 || pb !== 0 || pc !== 0) continue;
        const ua = uv[a * 2], ub = uv[b * 2], uc = uv[c * 2];
        if (Math.max(ua, ub, uc) - Math.min(ua, ub, uc) > 0.5) continue;
      } else {
        if (pa >= 2 || pb >= 2 || pc >= 2) continue;
        const nz = nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2];
        if (surface === 'front' ? nz < 0.3 : nz > -0.3) continue;
      }
      faces.push(a, b, c);
    }
    const o = new T.BufferGeometry();
    o.setAttribute('position', g.attributes.position);
    o.setAttribute('normal', g.attributes.normal);
    o.setAttribute('uv', new T.BufferAttribute(uv, 2));
    o.setIndex(faces);
    o.computeBoundingSphere();
    return o;
  }

  let envTex = null;

  /* ---------- Viewer ---------- */
  class Viewer {
    constructor(el, opts = {}) {
      this.el = el; this.opts = opts; this.item = null; this.selected = null; this.showZones = false; this.images = new Map(); this.looks = new Map();
      const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      r.setPixelRatio(Math.min(2, global.devicePixelRatio || 1));
      r.outputEncoding = T.sRGBEncoding;
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
      this.renderer = r; el.appendChild(r.domElement);
      r.domElement.className = 'gl';
      this.scene = new T.Scene();
      if (T.RoomEnvironment) {
        if (!envTex) { const pm = new T.PMREMGenerator(r); envTex = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; }
        this.scene.environment = envTex;
      }
      this.camera = new T.PerspectiveCamera(30, 1, 0.5, 600);
      const L = this.scene;
      L.add(new T.HemisphereLight(0xffffff, 0x6d6a64, 0.35));
      const key = new T.DirectionalLight(0xffffff, 1.05); key.position.set(-28, 42, 58); L.add(key);
      const rim = new T.DirectionalLight(0xffffff, 0.55); rim.position.set(20, 28, -60); L.add(rim);
      this.pivot = new T.Group(); this.scene.add(this.pivot);
      this.ray = new T.Raycaster();
      if (opts.interactive) this._bindPointer();
      this.controls = new T.OrbitControls(this.camera, r.domElement);
      Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.75, minPolarAngle: Math.PI * 0.16, maxPolarAngle: Math.PI * 0.64 });
      this.controls.addEventListener('start', () => { this.controls.autoRotate = false; if (this.onSpinChange) this.onSpinChange(false); });
      this._ro = new ResizeObserver(() => this.resize()); this._ro.observe(el);
      this.resize();
      this._dirty = new Set();
      const loop = () => {
        this._raf = requestAnimationFrame(loop);
        if (this._dirty.size) this._flush();
        this._tick(); this.controls.update(); this.renderer.render(this.scene, this.camera);
      };
      loop();
    }
    resize() {
      const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300;
      this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
    setItem(item, opts = {}) {
      this.item = item;
      const token = this._token = (this._token || 0) + 1;
      this._ready = loadModel(item.garment).then(model => {
        if (token !== this._token) return;
        this._build(item, model, opts);
      }).catch(err => { console.error(err); });
      return this._ready;
    }
    _build(item, model, opts) {
      while (this.pivot.children.length) {
        const c = this.pivot.children.pop();
        c.traverse(o => { if (o.material && o.material.map && o.material.map.isCanvasTexture && o.userData.surface) o.material.map.dispose(); });
      }
      const M = MODELS[item.garment];
      const geo = new T.BufferGeometry();
      ['position', 'normal', 'uv'].forEach(n => geo.setAttribute(n, model.geo.attributes[n]));
      geo.setIndex(model.geo.index);
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(model.nv * 3), 3));
      geo.boundingSphere = model.geo.boundingSphere;
      paint(model, item, geo);
      const isFleece = item.garment === 'hoodie';
      const mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: isFleece ? 0.95 : 0.9, metalness: 0, sheen: 1, sheenRoughness: 0.6, sheenColor: new T.Color(0xffffff).multiplyScalar(A.lum(item.color) < 0.3 ? 0.1 : 0.1), bumpMap: knit(), bumpScale: isFleece ? 0.012 : 0.008, envMapIntensity: 0.45 });
      if (item.garment === 'hat' && /trucker/i.test(item.style || '') && item.color2 && item.color2 !== item.color) {
        mat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
            .replace('#include <color_fragment>', `#include <color_fragment>
              if (vWp.z < -0.3 && vWp.y > 0.75 && length(vWp.xz) > 3.0) { vec2 g = vec2(atan(vWp.x, vWp.z) * 6.0, vWp.y * 6.4); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g) - 0.5; float h = smoothstep(0.26, 0.2, length(f)); diffuseColor.rgb *= 1.0 - 0.55 * h; }`);
        };
      }
      const body = new T.Mesh(geo, mat);
      this.pivot.add(body);
      this.surfaceMeshes = {};
      const surfaces = M.hat ? ['crown'] : ['front', 'back'];
      surfaces.forEach(id => {
        if (!model.overlays) model.overlays = {};
        if (!model.overlays[id]) model.overlays[id] = overlayGeo(model, id, item.garment);
        const flat = id !== 'crown';
        const b = M.print;
        const W = flat ? 1280 : 2048;
        const H = flat ? Math.round(W * (b.maxY - b.minY) / (b.maxX - b.minX)) : 512;
        const canvas = A.mk(W, H);
        const tex = new T.CanvasTexture(canvas);
        tex.encoding = T.sRGBEncoding;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        const omat = new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.82, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 0.5 });
        const m = new T.Mesh(model.overlays[id], omat); m.userData.surface = id; m.renderOrder = 2;
        this.pivot.add(m);
        this.surfaceMeshes[id] = { mesh: m, canvas, tex, flat, bounds: b, ppiX: flat ? W / (b.maxX - b.minX) : W / HAT_C, ppiY: flat ? H / (b.maxY - b.minY) : H / HAT_H };
      });
      const sh = new T.Mesh(new T.PlaneGeometry(M.hat ? 13 : 40, M.hat ? 12 : 13), new T.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false, toneMapped: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = M.floor; this.pivot.add(sh);
      const f = M.frame;
      this.target = new T.Vector3(0, f.y, f.z || 0); this.dist = f.dist;
      this.controls.target.copy(this.target);
      this.controls.minDistance = f.dist * 0.4; this.controls.maxDistance = f.dist * 1.5;
      if (!opts.keepCamera || !this._framed) this.setView(this.opts.startView || 'three', true);
      this._framed = true;
      this.redraw();
    }
    _camPos(az, el, dist) {
      return new T.Vector3(this.target.x + dist * Math.sin(az) * Math.cos(el), this.target.y + dist * Math.sin(el), this.target.z + dist * Math.cos(az) * Math.cos(el));
    }
    static views() { return { front: [0, 0.06], back: [Math.PI, 0.06], left: [Math.PI / 2, 0.06], right: [-Math.PI / 2, 0.06], three: [0.62, 0.16], 'three-back': [Math.PI - 0.62, 0.16] }; }
    setView(name, instant) {
      if (!this.target) return;
      const v = Viewer.views()[name] || Viewer.views().three;
      const el = this.item && this.item.garment === 'hat' ? v[1] + 0.16 : v[1];
      const to = this._camPos(v[0], el, this.dist);
      this.controls.autoRotate = false;
      if (instant) { this.camera.position.copy(to); this.camera.lookAt(this.target); this._anim = null; return; }
      const from = this.camera.position.clone().sub(this.target);
      const fs = new T.Spherical().setFromVector3(from), ts = new T.Spherical().setFromVector3(to.clone().sub(this.target));
      let dt = ts.theta - fs.theta; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
      this._anim = { t0: performance.now(), fs, dt, ts };
    }
    _tick() {
      const a = this._anim; if (!a) return;
      const t = Math.min(1, (performance.now() - a.t0) / 520); const e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const s = new T.Spherical(a.fs.radius + (a.ts.radius - a.fs.radius) * e, a.fs.phi + (a.ts.phi - a.fs.phi) * e, a.fs.theta + a.dt * e);
      this.camera.position.copy(new T.Vector3().setFromSpherical(s).add(this.target));
      this.camera.lookAt(this.target);
      if (t >= 1) this._anim = null;
    }
    spin(on) { this.controls.autoRotate = on; this.controls.autoRotateSpeed = 2.4; }

    /* ----- drawing ----- */
    _img(assetId) {
      if (this.images.has(assetId)) return this.images.get(assetId);
      const a = S.asset(assetId); if (!a) return null;
      const img = new Image(); img.onload = () => this.redraw(); img.src = a.src;
      this.images.set(assetId, img); return img;
    }
    _art(el, ppi) {
      if (el.type === 'text') {
        const r = A.renderText(el, Math.max(30, ppi));
        const k = 't|' + r.canvas.width + '|' + r.canvas.height + '|' + el.text + el.fill + el.outline + el.font + el.arc + '|' + el.method + el.printType;
        if (!this.looks.has(k)) { if (this.looks.size > 60) this.looks.clear(); this.looks.set(k, A.applyLook(r.canvas, el.method, el.printType)); }
        return this.looks.get(k);
      }
      const img = this._img(el.assetId); if (!img || !img.complete || !img.naturalWidth) return null;
      const k = el.assetId + '|' + el.method + '|' + el.printType;
      if (!this.looks.has(k)) this.looks.set(k, A.applyLook(img, el.method, el.printType));
      return this.looks.get(k);
    }
    toPx(sm, x, y) {
      if (sm.flat) return [(x - sm.bounds.minX) * sm.ppiX, (sm.bounds.maxY - y) * sm.ppiY];
      return [(HAT_U0 + x / HAT_C) * sm.canvas.width, (1 - y / HAT_H) * sm.canvas.height];
    }
    /* Redraw print canvases. Without arguments every surface redraws on the next frame (batched). */
    redraw(clean, only) {
      if (!this.item || !this.surfaceMeshes) return;
      if (clean) { Object.keys(this.surfaceMeshes).forEach(id => this._draw(id, true)); return; }
      (only ? [only] : Object.keys(this.surfaceMeshes)).forEach(id => this._dirty.add(id));
    }
    redrawNow() { if (!this.surfaceMeshes) return; Object.keys(this.surfaceMeshes).forEach(id => this._draw(id, false)); this._dirty.clear(); }
    _flush() { const ids = [...this._dirty]; this._dirty.clear(); ids.forEach(id => this.surfaceMeshes && this.surfaceMeshes[id] && this._draw(id, false)); }
    _draw(id, clean) {
      const sm = this.surfaceMeshes[id];
      const ctx = sm.canvas.getContext('2d');
      ctx.clearRect(0, 0, sm.canvas.width, sm.canvas.height);
      if (this.showZones && !clean) this._zones(ctx, sm, id);
      this.item.elements.filter(e => e.surface === id).forEach(el => this._drawEl(ctx, sm, el, !clean && el.id === this.selected));
      sm.tex.needsUpdate = true;
    }
    _repeat(sm, fn) {
      if (sm.flat) fn(0);
      else { fn(-sm.canvas.width); fn(0); fn(sm.canvas.width); }
    }
    _zones(ctx, sm, id) {
      (S.ZONES[this.item.garment] || []).filter(z => z.surface === id).forEach(z => {
        const [w, h] = z.max;
        this._repeat(sm, (off) => {
          const [cx, cy] = this.toPx(sm, z.x, z.y);
          ctx.save(); ctx.translate(cx + off, cy);
          ctx.strokeStyle = 'rgba(64,110,255,0.8)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
          ctx.strokeRect(-w * sm.ppiX / 2, -h * sm.ppiY / 2, w * sm.ppiX, h * sm.ppiY);
          ctx.fillStyle = 'rgba(64,110,255,0.95)'; ctx.font = `600 ${Math.round(sm.ppiX * 0.42)}px Inter, sans-serif`;
          ctx.fillText(z.label, -w * sm.ppiX / 2 + 4, -h * sm.ppiY / 2 - 8);
          ctx.restore();
        });
      });
    }
    _drawEl(ctx, sm, el, sel) {
      const art = this._art(el, sm.ppiX);
      const box = S.elBox(el);
      const w = box.w * sm.ppiX, h = box.h * sm.ppiY;
      const lift = A.raised(el.method, el.printType);
      this._repeat(sm, (off) => {
        const [cx, cy] = this.toPx(sm, el.x, el.y);
        if (cx + off < -w || cx + off > sm.canvas.width + w) return;
        ctx.save(); ctx.translate(cx + off, cy); ctx.rotate((el.rot || 0) * Math.PI / 180);
        if (art) {
          if (lift) { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = lift * sm.ppiX * 0.07; ctx.shadowOffsetY = lift * sm.ppiX * 0.045; }
          ctx.drawImage(art, -w / 2, -h / 2, w, h);
          ctx.shadowColor = 'transparent';
        }
        if (sel) {
          ctx.strokeStyle = '#3d6bff'; ctx.lineWidth = Math.max(3, sm.ppiX * 0.07); ctx.setLineDash([12, 8]);
          ctx.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); ctx.setLineDash([]);
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3d6bff';
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.rect(sx * (w / 2 + 6) - 7, sy * (h / 2 + 6) - 7, 14, 14); ctx.fill(); ctx.stroke(); });
        }
        ctx.restore();
      });
    }

    /* ----- interaction ----- */
    _hit(ev) {
      if (!this.surfaceMeshes) return null;
      const r = this.renderer.domElement.getBoundingClientRect();
      const m = new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(m, this.camera);
      const meshes = Object.values(this.surfaceMeshes).map(s => s.mesh);
      const hits = this.ray.intersectObjects(meshes, false);
      if (!hits.length || !hits[0].uv) return null;
      const h = hits[0]; const id = h.object.userData.surface; const sm = this.surfaceMeshes[id];
      let x, y;
      if (sm.flat) { x = sm.bounds.minX + h.uv.x * (sm.bounds.maxX - sm.bounds.minX); y = sm.bounds.minY + h.uv.y * (sm.bounds.maxY - sm.bounds.minY); }
      else { x = (h.uv.x - HAT_U0) * HAT_C; if (x > HAT_C / 2) x -= HAT_C; if (x < -HAT_C / 2) x += HAT_C; y = h.uv.y * HAT_H; }
      return { surface: id, x, y };
    }
    _elAt(p) {
      if (!this.item) return null;
      const els = this.item.elements.filter(e => e.surface === p.surface).slice().reverse();
      for (const el of els) {
        const b = S.elBox(el);
        let dx = p.x - el.x; if (p.surface === 'crown') { while (dx > HAT_C / 2) dx -= HAT_C; while (dx < -HAT_C / 2) dx += HAT_C; }
        const dy = p.y - el.y; const a = -(el.rot || 0) * Math.PI / 180;
        const lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(lx) <= b.w / 2 + 0.3 && Math.abs(ly) <= b.h / 2 + 0.3) return { el, dx, dy };
      }
      return null;
    }
    _bindPointer() {
      const c = this.renderer.domElement;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', (ev) => {
        if (this.opts.locked) return;
        const p = this._hit(ev); if (!p) return;
        const h = this._elAt(p);
        if (!h) return;
        this.controls.enabled = false;
        this.selected = h.el.id; if (this.onSelect) this.onSelect(h.el.id);
        this._drag = { id: h.el.id, ox: h.dx, oy: h.dy, surface: p.surface };
        c.setPointerCapture(ev.pointerId);
        this.redraw();
      });
      let lastHover = 0;
      c.addEventListener('pointermove', (ev) => {
        if (!this._drag) {
          const now = performance.now(); if (now - lastHover < 80) return; lastHover = now;
          const p = this._hit(ev); c.style.cursor = p && this._elAt(p) && !this.opts.locked ? 'move' : 'grab'; return;
        }
        this._pending = ev;
        if (this._moveQueued) return;
        this._moveQueued = true;
        requestAnimationFrame(() => {
          this._moveQueued = false;
          const e = this._pending; if (!this._drag || !e) return;
          const p = this._hit(e); if (!p || p.surface !== this._drag.surface) return;
          const el = this.item.elements.find(x => x.id === this._drag.id); if (!el) return;
          el.x = S.round(p.x - this._drag.ox, 2); el.y = S.round(p.y - this._drag.oy, 2);
          if (el.surface === 'crown') { if (el.x > HAT_C / 2 + 0.01) el.x -= HAT_C; if (el.x < -HAT_C / 2) el.x += HAT_C; }
          this._draw(el.surface, false);
          if (this.onDrag) this.onDrag(el);
        });
      });
      const end = () => { if (this._drag) { this._drag = null; this.controls.enabled = true; if (this.onDragEnd) this.onDragEnd(); } };
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    }

    /* ----- snapshots ----- */
    snapshot(view, size = 640) {
      if (!this.surfaceMeshes) return '';
      const prevPos = this.camera.position.clone(); const prevSel = this.selected; const prevZones = this.showZones; const spin = this.controls.autoRotate;
      this.selected = null; this.showZones = false; this.controls.autoRotate = false; this._anim = null;
      this.redraw(true);
      const v = Viewer.views()[view] || Viewer.views().three;
      const el = this.item.garment === 'hat' ? v[1] + 0.16 : v[1];
      this.camera.position.copy(this._camPos(v[0], el, this.dist * 0.92)); this.camera.lookAt(this.target);
      const w = this.el.clientWidth, h = this.el.clientHeight;
      this.renderer.setSize(size, size, false); this.camera.aspect = 1; this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      const out = A.mk(size, size); const x = out.getContext('2d');
      const g = x.createRadialGradient(size / 2, size * 0.42, size * 0.1, size / 2, size / 2, size * 0.75);
      g.addColorStop(0, '#fbfbfd'); g.addColorStop(1, '#e3e6ee');
      x.fillStyle = g; x.fillRect(0, 0, size, size);
      x.drawImage(this.renderer.domElement, 0, 0, size, size);
      const url = out.toDataURL('image/jpeg', 0.84);
      this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      this.camera.position.copy(prevPos); this.camera.lookAt(this.target);
      this.selected = prevSel; this.showZones = prevZones; this.controls.autoRotate = spin;
      this.redraw();
      return url;
    }
    snapshots() {
      const hat = this.item.garment === 'hat';
      return { front: this.snapshot(hat ? 'three' : 'front'), back: this.snapshot('back'), three: this.snapshot(hat ? 'left' : 'three') };
    }
    async ready() {
      await A.fontsReady;
      if (this._ready) await this._ready;
      const waits = this.item.elements.filter(e => e.type !== 'text').map(e => {
        const i = this._img(e.assetId);
        return i && !(i.complete && i.naturalWidth) ? new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }) : null;
      }).filter(Boolean);
      await Promise.all(waits);
      this.looks.clear(); this.redrawNow();
    }
    destroy() { cancelAnimationFrame(this._raf); this._ro.disconnect(); this.renderer.dispose(); }
  }

  /* Render missing mockup snapshots in the background (board, shop floor). */
  Viewer.backfill = async function (jobs, onJob) {
    const todo = jobs.filter(j => j.items.some(it => !it.snaps || it.snapsStale || it.snapsV !== Viewer.SNAP_V));
    if (!todo.length) return;
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:640px;height:640px;pointer-events:none';
    document.body.append(host);
    const v = new Viewer(host, {});
    for (const j of todo) {
      for (const it of j.items) {
        if (it.snaps && !it.snapsStale && it.snapsV === Viewer.SNAP_V) continue;
        v.setItem(it); await v.ready();
        it.snaps = v.snapshots(); it.snapsStale = false; it.snapsV = Viewer.SNAP_V;
        await new Promise(r => setTimeout(r, 0));
      }
      S.putJob(j); if (onJob) onJob(j);
    }
    v.destroy(); host.remove();
  };
  Viewer.SNAP_V = 2;
  Viewer.needsSnaps = (it) => !it.snaps || it.snapsStale || it.snapsV !== Viewer.SNAP_V;
  Viewer.preload = (garments) => garments.forEach(g => loadModel(g));

  global.MockupViewer = Viewer;
  global.MockupViewer.HAT_C = HAT_C;
})(window);
