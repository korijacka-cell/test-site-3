/* Upload artwork → optional background removal → saved asset id. Used by the studio and the work order. */
(function (global) {
  'use strict';
  const { esc, dialog, toast } = global.UI;
  const A = global.Art, S = global.Store;

  function readFile(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }
  function hasTransparency(img) {
    const c = A.mk(64, 64); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < d.length; i += 16) if (d[i] < 200) return true;
    return false;
  }
  function pickFile() {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
      i.onchange = () => res(i.files[0] || null); i.click();
    });
  }

  async function fromFile(file) {
    if (!file) return null;
    if (!/^image\//.test(file.type)) { toast('That file is not an image. Use PNG, JPG, WEBP or SVG.', 'bad'); return null; }
    const src = await readFile(file);
    const img = await A.loadImage(src).catch(() => null);
    if (!img) { toast('This image could not be opened. Try saving it as PNG or JPG.', 'bad'); return null; }
    const clear = hasTransparency(img);
    return new Promise(resolve => {
      const d = dialog(`
        <div><h3>Prepare artwork</h3><p class="muted small">${esc(file.name)} · ${img.naturalWidth}×${img.naturalHeight}px${clear ? ' · already has a transparent background' : ''}</p></div>
        <div class="bgr">
          <figure><figcaption>Original · tap to pick the background color</figcaption><div class="checker pick" id="bg-orig"></div></figure>
          <figure><figcaption>Result on the garment</figcaption><div class="checker" id="bg-out"></div></figure>
        </div>
        <div class="grid3">
          <label class="f">Background<select id="bg-on"><option value="on" ${clear ? '' : 'selected'}>Remove it</option><option value="off" ${clear ? 'selected' : ''}>Keep as is</option></select></label>
          <label class="f">Remove<select id="bg-mode"><option value="edges">Outside the logo only</option><option value="all">That color everywhere (holes in letters)</option></select></label>
          <label class="f">Strength <input type="range" id="bg-tol" min="4" max="80" value="28"></label>
        </div>
        <p class="small muted" id="bg-note">Background color: picked automatically from the edges.</p>
        <div class="modal-actions"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>Use this artwork</button></div>`, { wide: true });
      const orig = d.box.querySelector('#bg-orig'), out = d.box.querySelector('#bg-out');
      const showImg = img.cloneNode(); orig.append(showImg);
      let pick = null, result = null;
      const run = () => {
        const on = d.box.querySelector('#bg-on').value === 'on';
        result = on ? A.removeBackground(img, { tol: +d.box.querySelector('#bg-tol').value, mode: d.box.querySelector('#bg-mode').value, color: pick }) : A.trim((() => { const c = A.mk(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); return c; })(), 0).canvas;
        out.innerHTML = ''; out.append(result);
      };
      showImg.addEventListener('click', (e) => {
        const r = showImg.getBoundingClientRect();
        const px = Math.floor((e.clientX - r.left) / r.width * img.naturalWidth), py = Math.floor((e.clientY - r.top) / r.height * img.naturalHeight);
        const c = A.mk(img.naturalWidth, img.naturalHeight); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
        const p = x.getImageData(px, py, 1, 1).data; pick = [p[0], p[1], p[2]];
        d.box.querySelector('#bg-on').value = 'on';
        d.box.querySelector('#bg-note').innerHTML = `Background color: <span class="swatch" style="background:rgb(${pick.join(',')})"></span> picked from the image. <button class="linkish" type="button" id="bg-auto">Pick automatically</button>`;
        d.box.querySelector('#bg-auto').onclick = () => { pick = null; d.box.querySelector('#bg-note').textContent = 'Background color: picked automatically from the edges.'; run(); };
        run();
      });
      ['#bg-on', '#bg-mode', '#bg-tol'].forEach(s => d.box.querySelector(s).addEventListener('input', run));
      run();
      d.box.querySelector('[data-x]').onclick = () => { d.close(); resolve(null); };
      d.box.querySelector('[data-ok]').onclick = () => {
        const r = A.toDataURL(result, 1000);
        const id = S.addAsset(r.src, r.w, r.h, file.name);
        d.close(); resolve(id);
      };
    });
  }
  global.ArtFlow = { pickFile, fromFile };
})(window);
