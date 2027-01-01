/* 輸出成圖片：把畫面上的排版逐一畫到 canvas。
   不用 html2canvas 類套件，網路字體（粉圓、芫荽等）與 iPad Safari 都能正確輸出。 */
async function pageToCanvas(doc, page, scale = 2) {
  const host = document.createElement('div');
  host.className = 'offscreen'; host.innerHTML = sheetHTML(doc, page); document.body.append(host);
  try {
    const sheet = host.firstElementChild, t = lookOf(doc.look);
    const all = sheet.textContent + '字';
    await Promise.race([Promise.all(['400', '600'].map(w => document.fonts.load(`${w} 20px ${t.font}`, all).catch(() => 0))), new Promise(r => setTimeout(r, 6000))]);
    await Promise.all([...sheet.querySelectorAll('img')].map(i => i.decode().catch(() => 0)));
    const R = sheet.getBoundingClientRect(), cv = document.createElement('canvas');
    scale = Math.min(scale, 15e3 / R.height);
    cv.width = Math.round(R.width * scale); cv.height = Math.round(R.height * scale);
    const c = cv.getContext('2d'); c.scale(scale, scale);
    const at = el => { const r = el.getBoundingClientRect(); return [r.left - R.left, r.top - R.top, r.width, r.height]; };
    const rr = (x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

    c.fillStyle = t.bg; c.fillRect(0, 0, R.width, R.height);
    c.fillStyle = c.strokeStyle = t.line; c.lineWidth = 1;
    if (t.pat === 'dots') for (let y = 12; y < R.height; y += 24) for (let x = 12; x < R.width; x += 24) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
    if (t.pat === 'grid' || t.pat === 'lines') { const g = t.pat === 'grid' ? 26 : 34; for (let y = g; y < R.height; y += g) c.fillRect(0, y - 1, R.width, 1); if (t.pat === 'grid') for (let x = g; x < R.width; x += g) c.fillRect(x - 1, 0, 1, R.height); }

    const box = el => {
      const s = getComputedStyle(el), [x, y, w, h] = at(el), r = parseFloat(s.borderTopLeftRadius) || 0, bw = parseFloat(s.borderTopWidth) || 0;
      if (!/, 0\)$|transparent/.test(s.backgroundColor)) { c.fillStyle = s.backgroundColor; rr(x, y, w, h, r); c.fill(); }
      if (bw && s.borderTopStyle !== 'none') { c.strokeStyle = s.borderTopColor; c.lineWidth = bw; c.setLineDash(s.borderTopStyle === 'dashed' ? [bw * 4, bw * 3] : []); rr(x + bw / 2, y + bw / 2, w - bw, h - bw, r - bw / 2); c.stroke(); c.setLineDash([]); }
    };
    const text = el => {
      const s = getComputedStyle(el), node = el.firstChild; if (!node || !node.data) return;
      c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; c.fillStyle = s.color; c.textBaseline = 'alphabetic';
      const asc = c.measureText('字').fontBoundingBoxAscent, rg = document.createRange(); let i = 0, line = null;
      const flush = () => { if (line && line.s.trim()) c.fillText(line.s, line.x, line.y + asc); line = null; };
      for (const ch of node.data) {
        rg.setStart(node, i); rg.setEnd(node, i += ch.length); if (ch === '\n') { flush(); continue; }
        const q = rg.getClientRects()[0]; if (!q) continue;
        const x = q.left - R.left, y = q.top - R.top;
        if (!line || Math.abs(line.y - y) > 4) { flush(); line = { s: '', x, y }; }
        line.s += ch;
      }
      flush();
    };
    const img = el => {
      const [x, y, w, h] = at(el); if (!el.naturalWidth) return;
      c.save(); rr(x, y, w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0); c.clip(); c.drawImage(el, x, y, w, h); c.restore();
    };
    sheet.querySelectorAll('.b').forEach(b => { box(b); b.querySelectorAll('.drop').forEach(box); b.querySelectorAll('.ph-img').forEach(img); });
    sheet.querySelectorAll('.ptitle,.bh,.bt,.cap,.drop b').forEach(e => { if (e.classList.contains('ptitle') || e.classList.contains('bh')) box(e); text(e); });
    sheet.querySelectorAll('.stk').forEach(s => {
      const [x, y, w, h] = at(s), i = s.querySelector('img');
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(+i.dataset.r * Math.PI / 180); c.drawImage(i, -w / 2, -h / 2, w, h); c.restore();
    });
    if (t.frame !== 'none') {
      const f = { line: [2, []], dash: [3, [12, 8]], thick: [10, []] }[t.frame], i = 14 + f[0] / 2;
      c.strokeStyle = t.acc; c.lineWidth = f[0]; c.setLineDash(f[1]); rr(i, i, R.width - i * 2, R.height - i * 2, 10); c.stroke();
    }
    return cv;
  } finally { host.remove(); }
}
/* pages：要輸出的頁面；多頁會接成一張長圖。回傳 Blob */
async function exportImage(doc, pages, type) {
  const cs = []; for (const p of pages) cs.push(await pageToCanvas(doc, p, pages.length > 1 ? 1.5 : 2));
  const W = Math.max(...cs.map(c => c.width)), H = cs.reduce((s, c) => s + c.height * W / c.width, 0);
  const k = Math.min(1, 15000 / H, Math.sqrt(16e6 / (W * H)));          // iPad / iPhone 的 canvas 上限約 1600 萬像素
  const out = document.createElement('canvas'); out.width = Math.floor(W * k); out.height = Math.floor(H * k);
  const c = out.getContext('2d'); let y = 0;
  cs.forEach(p => { const h = p.height * W / p.width * k; c.drawImage(p, 0, y, out.width, Math.ceil(h)); y += h; });
  return new Promise((ok, no) => out.toBlob(b => b ? ok(b) : no(new Error('blob')), type, .92));
}
async function saveFile(blob, name) {
  if (window.claude && window.claude.use) {
    const d = await window.claude.use('downloads'); if (!d) return false;
    try { await d.save({ filename: name, data: blob }); return true; } catch { return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); return true;
}
/* 上傳前壓縮：長邊 1280px 的 JPEG，手機照片約從 4MB 降到 0.2–0.3MB */
async function shrink(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const i = new Image(); i.src = url; await i.decode();
    const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(i.naturalWidth * k); cv.height = Math.round(i.naturalHeight * k);
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(i, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', .8);
  } finally { URL.revokeObjectURL(url); }
}
