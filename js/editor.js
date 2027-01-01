/* 編輯器：學生改作品、老師改模板共用。 */
const Ed = {
  doc: null, kind: 'works', pi: 0, sel: null, stk: null, tab: 'add', open: false, hist: [], timer: 0, state: '',
  get page() { return this.doc.pages[this.pi]; },
  get tpl() { return this.kind === 'templates'; },

  async start(kind, id) { const d = clone(Store.db[kind].find(d => d.id === id)), got = Store.takeDraft?.(kind, d); await Store.openDoc?.(d); Object.assign(this, { kind, doc: d, pi: 0, sel: null, stk: null, tab: 'add', open: false, hist: [], state: '已儲存' }); this.render(); if (got) { this.save(); toast('已找回上次沒存到雲端的內容'); } },
  mark() { const s = JSON.stringify(this.doc); if (this.hist.at(-1) !== s) { this.hist.push(s); if (this.hist.length > 60) this.hist.shift(); } const u = document.getElementById('undo'); if (u) u.disabled = false; },
  undo() { const cur = JSON.stringify(this.doc); while (this.hist.at(-1) === cur) this.hist.pop(); if (!this.hist.length) return; const st = this.doc.status; this.doc = JSON.parse(this.hist.pop()); if (st) this.doc.status = st; this.pi = Math.min(this.pi, this.doc.pages.length - 1); this.sel = this.stk = null; this.save(); this.render(); },
  save() { this.say('儲存中…'); Store.draft?.(this.kind, this.doc); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), Store.cloud ? 1200 : 500); },
  /* 一次只送一筆，避免自己和自己衝突。回傳是否已存好 */
  flush() { clearTimeout(this.timer); this.timer = 0; return this.queue = (this.queue || Promise.resolve()).then(() => this.push()); },
  async push() {
    const doc = this.doc; if (!doc) return true;
    const r = await Store.saveDoc(this.kind, doc);
    if (r === true) { if (!this.timer) { Store.dropDraft?.(this.kind, doc.id); this.say('已儲存'); } return true; }
    if (this.doc !== doc) return false;
    if (r && r.conflict) {                          // 另一台裝置改過同一頁：兩份都留下來
      const i = doc.pages.findIndex(p => p.id === r.conflict); if (i < 0) return false;
      const mine = freshPages([doc.pages[i]])[0]; mine.title += '（這台裝置的版本）'; doc.pages[i] = clone(r.server); doc.pages.push(mine);
      await Store.openDoc(doc); this.sel = this.stk = null; this.save(); this.render(); toast('這一頁在另一台裝置改過，兩個版本都保留了'); return false;
    }
    if (r === 'locked') { this.say('已鎖定'); toast('這份作品已經繳交或批閱，現在不能修改'); return false; }
    this.say(Store.cloud ? '尚未連線，會自動重試' : '暫存在這個分頁'); if (Store.cloud && !this.timer) this.timer = setTimeout(() => this.flush(), 6000); return false;
  },
  say(t) { this.state = t; const e = document.getElementById('saved'); if (e) e.textContent = t; },
  change(fn) { this.mark(); fn(); this.save(); this.draw(); this.drawPages(); },

  render() {
    const d = this.doc;
    app.innerHTML = `<div class="ed">
      <header class="etop"><button class="iconb" data-act="close" aria-label="回到列表" title="回到列表">${ic('back')}</button>
        <input id="dtitle" value="${esc(d.title)}" aria-label="${this.tpl ? '模板' : '作品'}名稱"><span id="saved">${this.state}</span>
        <span class="acts"><button class="iconb" id="undo" data-act="undo" aria-label="復原" title="復原" ${this.hist.length ? '' : 'disabled'}>${ic('undo')}</button>
        <button class="btn soft" data-act="preview">${ic('eye')}<i>預覽網頁</i></button><button class="btn soft" data-act="export">${ic('out')}<i>輸出圖片</i></button>
        ${this.tpl ? `<button class="btn" data-act="dispatch" data-id="${d.id}">${ic('send')}<i>派發給班級</i></button>` : d.assignmentId ? `<button class="btn" data-act="submit">${ic('send')}<i>繳交</i></button>` : ''}</span></header>
      ${d.status === 'returned' && d.feedback ? `<p class="fb"><b>老師回饋</b>${esc(d.feedback)}</p>` : ''}
      <div class="emain"><nav id="pages" aria-label="頁面"></nav><main id="stage"></main>
        <aside id="panel"></aside></div></div>`;
    this.drawPages(); this.draw(); this.drawPanel();
  },
  drawPages() {
    document.getElementById('pages').innerHTML = this.doc.pages.map((p, i) => `<div class="pg${i === this.pi ? ' on' : ''}"><button data-act="page" data-i="${i}" ${i === this.pi ? 'aria-current="page"' : ''}>${esc(p.title || '未命名')}</button>${i === this.pi ? `<span>${i ? `<button data-act="pg-up" aria-label="頁面往前" title="頁面往前">${ic('up')}</button>` : ''}<button data-act="pg-copy" aria-label="複製這頁" title="複製這頁">${ic('copy')}</button>${this.doc.pages.length > 1 ? `<button data-act="pg-del" aria-label="刪除這頁" title="刪除這頁">${ic('trash')}</button>` : ''}</span>` : ''}</div>`).join('') + `<button class="addpg" data-act="pg-add">${ic('plus')}新增頁面</button>`;
  },
  draw() {
    const st = document.getElementById('stage'); if (!st) return;
    st.innerHTML = sheetHTML(this.doc, this.page, { edit: true, tpl: this.tpl, sel: this.sel, stk: this.stk });
    st.querySelectorAll('textarea').forEach(grow);
  },
  drawPanel() {
    const L = this.doc.look, t = lookOf(L), tabs = [['add', 'plus', '新增'], ['look', 'palette', '風格'], ['stick', 'sticker', '裝飾']];
    const body = {
      add: () => `<div class="adds">${[['text', 'text', '文字框'], ['head', 'head', '小標題'], ['image', 'image', '照片框'], ['pair', 'half', '並排照片框']].map(a => `<button data-act="add" data-t="${a[0]}">${ic(a[1])}${a[2]}</button>`).join('')}</div><p class="tip">照片框放好後，點一下框就能選照片或拍照。新的內容會加在選取的區塊下面。</p>`,
      look: () => `<h3>主題</h3><div class="themes">${THEMES.map(x => `<button data-act="theme" data-v="${x.id}" aria-pressed="${x.id === L.theme}" style="background:${x.bg};color:${x.ink}"><i style="background:${x.card}"></i><i style="background:${x.acc}"></i>${x.name}</button>`).join('')}</div>
        <h3>重點色</h3><div class="accs">${ACCENTS.map(a => `<button data-act="acc" data-v="${a}" aria-pressed="${a === t.acc}" aria-label="重點色 ${a}" style="background:${a}"></button>`).join('')}</div>
        <h3>字體</h3><div class="opts">${FONTS.map(f => `<button data-act="font" data-v="${f.id}" aria-pressed="${f.id === L.font}" style='font-family:${f.css}'>${f.name}</button>`).join('')}</div>
        <h3>邊框</h3><div class="opts">${FRAMES.map(f => `<button data-act="frame" data-v="${f.id}" aria-pressed="${f.id === L.frame}">${f.name}</button>`).join('')}</div>`,
      stick: () => `<div class="stks">${Object.entries(STICKERS).map(([k, s]) => `<button data-act="stick" data-v="${k}" aria-label="${s[0]}" title="${s[0]}"><img alt="" src="${s[1]}"></button>`).join('')}</div><p class="tip">點一下加入頁面，再拖曳到想要的位置。</p>`,
    }[this.tab]();
    const p = document.getElementById('panel'); p.className = this.open ? 'open' : '';
    p.innerHTML = `<div class="tabs">${tabs.map(x => `<button data-act="tab" data-v="${x[0]}" aria-pressed="${x[0] === this.tab}">${ic(x[1])}${x[2]}</button>`).join('')}</div><div class="pbody">${body}</div>`;
  },
  insert(...bs) { const b = bs[0]; this.change(() => { const l = this.page.blocks, i = l.findIndex(x => x.id === this.sel); l.splice(i < 0 ? l.length : i + 1, 0, ...bs); this.sel = b.id; this.stk = null; }); this.reveal(b.id); },
  reveal(id) { const e = document.querySelector(`#stage [data-b="${id}"]`); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (!e.matches('.image')) e.querySelector('textarea')?.focus({ preventScroll: true }); } },
  pick(cam, target) { this.target = target; const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (cam) i.capture = 'environment'; i.id = 'filein'; i.hidden = true; document.getElementById('filein')?.remove(); document.body.append(i); i.onchange = () => { if (i.files[0]) this.photo(i.files[0]); i.remove(); }; i.click(); },
  async photo(file) {
    const doc = this.doc, tg = this.target; toast('正在整理照片…');
    let small; try { small = await shrink(file); } catch { toast('這張照片打不開，換一張 JPG 或 PNG 試試'); return; }
    try {
      const src = await Store.addAsset(small); if (this.doc !== doc) return;
      const b = tg && doc.pages.flatMap(p => p.blocks).find(b => b.id === tg);
      if (b) this.change(() => { b.src = src; }); else this.insert(B.image(src)); toast('照片已加入');
    } catch { toast('照片沒有上傳成功，請確認網路後再試一次'); }
  },

  act(a, el) {
    const L = this.doc.look, pages = this.doc.pages, bid = el.closest('[data-b]')?.dataset.b, bl = this.page.blocks, i = bl.findIndex(b => b.id === (bid || this.sel)), b = bl[i], s = this.page.stickers.find(s => s.id === this.stk);
    const next = (list, v) => list[(list.indexOf(v) + 1) % list.length], go = n => { this.pi = n; this.sel = this.stk = null; };
    const look = o => { this.change(() => Object.assign(L, o)); this.drawPanel(); };
    const M = {
      close: async () => { await this.flush(); clearTimeout(this.timer); this.timer = 0; this.doc = null; home(); },
      undo: () => this.undo(), preview: () => { openPreview(this.doc, { tpl: this.tpl, pi: this.pi }); }, export: () => openExport(this.doc, this.pi),
      submit: async () => { await this.flush(); const [n, all] = progress(this.doc); dialog('確認繳交？', `<p>${n < all ? `還有 ${all - n} 格沒有內容，也可以先交。` : '所有欄位都已完成。'}繳交後會先鎖定，需要修改時可以收回。</p>`, '繳交', async () => { if (!await this.flush()) { toast('內容還沒存好，請確認網路後再繳交'); return; } await Store.setStatus(this.doc.id, 'submitted'); this.doc = null; home(); toast('已繳交'); }); },
      page: () => { go(+el.dataset.i); this.drawPages(); this.draw(); },
      'pg-add': () => { this.change(() => { pages.push(blankPage('第 ' + (pages.length + 1) + ' 頁')); go(pages.length - 1); }); },
      'pg-copy': () => this.change(() => { const p = freshPages([this.page])[0]; p.title += ' 2'; pages.splice(this.pi + 1, 0, p); go(this.pi + 1); }),
      'pg-del': () => { this.change(() => { pages.splice(this.pi, 1); go(Math.max(0, this.pi - 1)); }); toast('頁面已刪除，按「復原」可以還原'); },
      'pg-up': () => this.change(() => { const [p] = pages.splice(this.pi, 1); pages.splice(this.pi - 1, 0, p); go(this.pi - 1); }),
      tab: () => { this.open = !(this.open && this.tab === el.dataset.v); this.tab = el.dataset.v; this.drawPanel(); },
      add: () => { const t = el.dataset.t; this.open = false; this.drawPanel(); if (t === 'pair') this.insert(B.image(null, '', '點這裡放照片', 'half'), B.image(null, '', '點這裡放照片', 'half')); else this.insert(t === 'image' ? B.image(null, '', '點這裡放照片') : B[t]()); },
      pick: () => this.pick(false, b.id), shoot: () => this.pick(true, b.id),
      theme: () => look({ theme: el.dataset.v, acc: null }), acc: () => look({ acc: el.dataset.v }), font: () => look({ font: el.dataset.v }), frame: () => look({ frame: el.dataset.v }),
      stick: () => { this.open = false; this.drawPanel(); this.change(() => { const n = this.page.stickers.length; const x = { id: uid(), k: el.dataset.v, on: this.sel || 'head', x: 50 + (n % 5) * 9, y: 50, s: 80, r: 0 }; this.page.stickers.push(x); this.stk = x.id; this.sel = null; }); document.querySelector('#stage .stk.on')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
      'b-up': () => i > 0 && this.change(() => bl.splice(i - 1, 0, bl.splice(i, 1)[0])), 'b-down': () => i < bl.length - 1 && this.change(() => bl.splice(i + 1, 0, bl.splice(i, 1)[0])),
      'b-w': () => this.change(() => { b.w = b.w === 'half' ? 'full' : 'half'; }), 'b-box': () => this.change(() => { b.box = next(['card', 'note', 'stitch', 'plain'], b.box); }),
      'b-size': () => this.change(() => { b.size = next(['m', 'l', 's'], b.size); }), 'b-align': () => this.change(() => { b.align = next(['left', 'center'], b.align); }),
      'b-del': () => { this.change(() => { bl.splice(i, 1); this.page.stickers = this.page.stickers.filter(s => s.on !== b.id); this.sel = null; }); toast('已刪除，按「復原」可以還原'); },
      's-big': () => this.change(() => { s.s = Math.min(220, s.s + 20); }), 's-small': () => this.change(() => { s.s = Math.max(40, s.s - 20); }), 's-rot': () => this.change(() => { s.r = (s.r + 15) % 360; }),
      's-del': () => this.change(() => { this.page.stickers = this.page.stickers.filter(x => x !== s); this.stk = null; }),
    };
    if (M[a]) { M[a](); return true; }
  },
};
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };

document.addEventListener('input', e => {
  if (!Ed.doc) return; const t = e.target, f = t.dataset.f;
  if (t.id === 'dtitle') { Ed.doc.title = t.value; Ed.save(); return; }
  if (!f || !t.closest('#stage')) return;
  if (f === 'ptitle') { Ed.page.title = t.value; Ed.drawPages(); } else { const b = Ed.page.blocks.find(b => b.id === t.closest('[data-b]').dataset.b); if (b) b[f] = t.value; }
  if (t.tagName === 'TEXTAREA') grow(t); Ed.save();
});
document.addEventListener('focusin', e => { if (Ed.doc && e.target.matches('#stage [data-f],#dtitle')) Ed.mark(); });
addEventListener('resize', () => document.querySelectorAll('#stage textarea').forEach(grow));

/* 選取區塊、拖曳貼紙（滑鼠與觸控共用） */
document.addEventListener('pointerdown', e => {
  if (!Ed.doc || !e.target.closest('#stage') || e.target.closest('button,input')) return;
  const el = e.target.closest('.stk');
  if (!el) return;
  e.preventDefault(); const s = Ed.page.stickers.find(s => s.id === el.dataset.s), r0 = el.getBoundingClientRect(), dx = e.clientX - r0.left - r0.width / 2, dy = e.clientY - r0.top - r0.height / 2;
  let moved = false; const x0 = e.clientX, y0 = e.clientY;
  const move = v => { if (!moved && Math.hypot(v.clientX - x0, v.clientY - y0) < 4) return; if (!moved) Ed.mark(); moved = true; const p = el.parentElement.getBoundingClientRect(); el.style.left = (v.clientX - dx - p.left) / p.width * 100 + '%'; el.style.top = (v.clientY - dy - p.top) / p.height * 100 + '%'; };
  const up = v => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (moved) {                                    // 放開後附著在最近的區塊：手機改成單欄時貼紙仍跟著它
      const sh = document.querySelector('#stage .sheet').getBoundingClientRect(), R = el.getBoundingClientRect(), cx = Math.max(sh.left + 10, Math.min(sh.right - 10, R.left + R.width / 2)), cy = Math.max(sh.top + 10, Math.min(sh.bottom - 10, R.top + R.height / 2));
      let best = null, bd = 1e9; document.querySelectorAll('#stage [data-b]').forEach(b => { const q = b.getBoundingClientRect(), d = Math.hypot(Math.max(q.left - cx, 0, cx - q.right), Math.max(q.top - cy, 0, cy - q.bottom)); if (d < bd) { bd = d; best = b; } });
      const q = best.getBoundingClientRect(); s.on = best.dataset.b; s.x = +((cx - q.left) / q.width * 100).toFixed(1); s.y = +((cy - q.top) / q.height * 100).toFixed(1); Ed.save();
    }
    Ed.stk = s.id; Ed.sel = null; Ed.draw();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
const select = (id, focusField) => {
  if (Ed.sel === id && !Ed.stk) return; Ed.sel = id; Ed.stk = null;
  document.querySelectorAll('#stage .on').forEach(x => x.classList.remove('on')); document.querySelectorAll('#stage .bbar,#stage .sbar').forEach(x => x.remove());
  const el = id && document.querySelector(`#stage .b[data-b="${id}"]`), b = Ed.page.blocks.find(b => b.id === id);
  if (el && b) { el.classList.add('on'); el.insertAdjacentHTML('afterbegin', barHTML(b)); }      // 不重畫整頁，輸入中的注音不會被打斷
};
document.addEventListener('click', e => {
  if (!Ed.doc || !e.target.closest('#stage') || e.target.closest('.stk,button')) return;
  const id = e.target.closest('.b')?.dataset.b || null; select(id);
  if (e.target.closest('.drop')) Ed.pick(false, id);                    // 點照片框任何地方都能選照片
});
document.addEventListener('focusin', e => { if (Ed.doc && e.target.matches('#stage .b [data-f]')) select(e.target.closest('.b').dataset.b); });
document.addEventListener('keydown', e => {
  if (!Ed.doc || document.querySelector('#layer>*')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('textarea,input')) { e.preventDefault(); Ed.undo(); }
  const id = e.target.dataset?.s; if (!id) return; const s = Ed.page.stickers.find(s => s.id === id), d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
  if (d) { e.preventDefault(); Ed.stk = id; Ed.change(() => { s.x += d[0]; s.y += d[1]; }); } else if (e.key === 'Delete' || e.key === 'Backspace') Ed.change(() => { Ed.page.stickers = Ed.page.stickers.filter(x => x !== s); Ed.stk = null; }); else return;
  document.querySelector(`#stage [data-s="${id}"]`)?.focus();
});
addEventListener('pagehide', () => { if (Ed.doc && Ed.timer) Ed.flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && Ed.doc && Ed.timer) Ed.flush(); });
