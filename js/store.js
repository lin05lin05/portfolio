/* 資料層。畫面只透過 Store 讀寫資料：
   讀：Store.db（記憶體快取）   寫：Store.xxx()（全部是 async）
   這支是示範模式（存在瀏覽器）。js/config.js 填好 Supabase 之後，cloud.js 會把同名函式換成雲端版。 */
const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now();
const clone = o => JSON.parse(JSON.stringify(o));
const now = () => new Date().toISOString();

const Store = {
  db: null, idb: null,

  async open() {
    try {
      this.idb = await new Promise((ok, no) => {
        const r = indexedDB.open('warm-portfolio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      });
      this.db = await new Promise((ok, no) => {
        const r = this.idb.transaction('kv').objectStore('kv').get('db');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      });
    } catch { this.idb = null; }
    if (this.db?.v === 1) {                       // 舊示範資料改用新的預設字體，內容不動
      const old = /^(t[1-3]|w[0-8])$/;
      [...this.db.works, ...this.db.templates].forEach(d => { if (old.test(d.id) && d.look.font === 'round') d.look.font = 'plain'; });
      this.db.v = 2; await this.persist();
    }
    if (!this.db) { this.db = seed(); await this.persist(); }
  },
  persist() {
    if (!this.idb) return Promise.resolve(false);
    return new Promise(ok => {
      try {
        const t = this.idb.transaction('kv', 'readwrite');
        t.objectStore('kv').put(this.db, 'db');
        t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false);
      } catch { ok(false); }
    });
  },
  async reset() { this.db = seed(); await this.persist(); },

  /* ── 班級 ── classes / class_members */
  async createClass(teacherId, name) {               // insert classes（代碼由資料庫產生）
    const c = { id: uid(), name, teacherId, code: newCode(), members: [] };
    this.db.classes.push(c); await this.persist(); return c;
  },
  async joinClass(studentId, code) {                 // rpc join_class
    const c = this.db.classes.find(c => c.code === code.trim().toUpperCase());
    if (!c) return { error: '找不到這個代碼，請再確認老師提供的六碼代碼' };
    if (c.members.includes(studentId)) return { error: `你已經在「${c.name}」裡了` };
    c.members.push(studentId);
    this.db.assignments.filter(a => a.classId === c.id).forEach(a => this._issue(a, studentId));   // 晚加入也補發
    await this.persist(); return { cls: c };
  },

  /* ── 模板 ── templates / template_pages */
  async createTemplate(teacherId) {
    const t = { id: uid(), teacherId, title: '新的模板', look: { theme: 'cream', font: 'plain', frame: 'none', acc: null }, pages: [blankPage('第一頁')], updatedAt: now() };
    this.db.templates.push(t); await this.persist(); return t;
  },
  async copyTemplate(id) {
    const t = clone(this.db.templates.find(t => t.id === id));
    t.id = uid(); t.title += '（副本）'; t.pages = freshPages(t.pages); this.db.templates.push(t); await this.persist(); return t;
  },
  async deleteTemplate(id) { this.db.templates = this.db.templates.filter(t => t.id !== id); await this.persist(); },

  /* ── 派發 ── rpc dispatch_template：每位學生各一份獨立副本 */
  async dispatch(templateId, classId, title, due) {
    const t = this.db.templates.find(t => t.id === templateId), c = this.db.classes.find(c => c.id === classId);
    const a = { id: uid(), classId, title, due, look: clone(t.look), pages: clone(t.pages), createdAt: now() };  // 快照：之後改模板不影響已派發的作業
    this.db.assignments.push(a); c.members.forEach(s => this._issue(a, s));
    await this.persist(); return a;
  },
  _issue(a, studentId) {
    if (this.db.works.some(w => w.assignmentId === a.id && w.studentId === studentId)) return;
    this.db.works.push({ id: uid(), studentId, classId: a.classId, assignmentId: a.id, title: a.title, status: 'todo', feedback: '', look: clone(a.look), pages: freshPages(a.pages), updatedAt: now() });
  },

  /* ── 作品 ── works / work_pages */
  async createWork(studentId) {
    const w = { id: uid(), studentId, classId: null, assignmentId: null, title: '我的新作品', status: 'doing', feedback: '', look: { theme: 'cream', font: 'plain', frame: 'none', acc: null }, pages: [blankPage('首頁')], updatedAt: now() };
    this.db.works.push(w); await this.persist(); return w;
  },
  async saveDoc(kind, doc) {                         // 作品：rpc save_page；模板：update template_pages
    const list = this.db[kind], i = list.findIndex(d => d.id === doc.id);
    if (i < 0) return false;
    const d = clone(doc); d.updatedAt = now(); if (d.status === 'todo') d.status = 'doing';
    list[i] = d; return this.persist();
  },
  async setStatus(id, status, feedback) {            // rpc submit_work / review_work
    const w = this.db.works.find(w => w.id === id);
    w.status = status; if (feedback != null) w.feedback = feedback; await this.persist(); return w;
  },
  async deleteWork(id) { this.db.works = this.db.works.filter(w => w.id !== id); await this.persist(); },

  /* ── 圖片 ── 正式版：storage bucket「photos」+ assets 表 */
  async addAsset(dataUrl) { const id = uid(); this.db.assets[id] = dataUrl; await this.persist(); return id; },
  /* ── 學生帳號 ── rpc folio_create_students / folio_reset_password */
  async createStudents(classId, prefix, names, password) {
    const c = this.db.classes.find(c => c.id === classId), out = []; let k = 0;
    for (const name of names) {
      let username; do username = prefix.toLowerCase() + String(++k).padStart(2, '0'); while (this.db.users.some(u => u.username === username));
      const u = { id: uid(), name, username, role: 'student', mine: true }; this.db.users.push(u); c.members.push(u.id); out.push({ username, name });
      this.db.assignments.filter(a => a.classId === classId).forEach(a => this._issue(a, u.id));
    }
    await this.persist(); return out;
  },
  async resetPassword() {},
  async removeMember(classId, studentId) { const c = this.db.classes.find(c => c.id === classId); c.members = c.members.filter(s => s !== studentId); await this.persist(); },
  assetUrl(id) { return this.db.assets[id] || ART[id] || ''; },
};

const newCode = () => { const s = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(6)); return [...r].map(n => s[n % s.length]).join(''); };
const blankPage = title => ({ id: uid(), title, blocks: [B.text('', '在這裡輸入內容…')], stickers: [] });
/* 區塊格式（正式版存在 pages.blocks 這個 jsonb 欄位） */
const B = {
  head:  (text = '', hint = '小標題') => ({ id: uid(), type: 'head', w: 'full', text, hint }),
  text:  (text = '', hint = '輸入文字…', w = 'full', box = 'card') => ({ id: uid(), type: 'text', w, box, size: 'm', align: 'left', text, hint }),
  image: (src = null, cap = '', hint = '放一張照片', w = 'full', box = 'card') => ({ id: uid(), type: 'image', w, box, src, cap, hint }),
};
/* 複製頁面時給全新的 id，貼紙的附著對象一併換掉 */
function freshPages(pages) {
  return clone(pages).map(p => {
    const map = { head: 'head' };
    p.id = uid(); p.blocks.forEach(b => { map[b.id] = uid(); b.id = map[b.id]; });
    p.stickers.forEach(s => { s.id = uid(); s.on = map[s.on] || 'head'; }); return p;
  });
}
/* 完成度：有內容的格子 / 全部格子 */
const progress = d => { const b = d.pages.flatMap(p => p.blocks).filter(b => b.type !== 'head'); return [b.filter(b => b.type === 'image' ? b.src : b.text.trim()).length, b.length]; };

function seed() {
  const T = 'teacher', names = ['林小安', '陳柏宇', '王語晴', '張子恩', '許家寧', '吳承恩'];
  const users = [{ id: T, name: '佳玲老師', role: 'teacher' }, ...names.map((n, i) => ({ id: 's' + i, name: n, username: 'c5030' + (i + 1), role: 'student', mine: true }))];
  const look = (theme, font = 'plain', frame = 'none') => ({ theme, font, frame, acc: null });
  const st = (k, on, x, y, s = 72, r = 0) => ({ id: uid(), k, on, x, y, s, r });
  const pg = (title, blocks, stickers = []) => ({ id: uid(), title, blocks, stickers });

  const plant = (o = {}) => [
    pg('認識我的植物', [B.image(o.p1, o.c1, '拍一張植物的照片', 'half'), B.text(o.t1, '這是什麼植物？放在哪裡觀察？', 'half'), B.head('我的預測', ''), B.text(o.t2, '你覺得兩個星期後它會變成什麼樣子？', 'full', 'note')], [st('sprout', 'head', 92, 50, 84, 8)]),
    pg('成長紀錄', [B.image(o.p2, o.c2, '第一週的照片', 'half'), B.image(o.p3, o.c3, '第二週的照片', 'half'), B.text(o.t3, '兩張照片有什麼不一樣？可以寫高度、葉子數量…')], [st('sun', 'head', 92, 50, 80)]),
    pg('我的發現', [B.text(o.t4, '這次觀察你最意外的事情是什麼？'), B.text(o.t5, '如果再種一次，你會怎麼做？', 'full', 'note')], [st('bulb', 'head', 92, 50, 76, 10)]),
  ];
  const templates = [
    { id: 't1', teacherId: T, title: '植物觀察日記', look: look('nature', 'serif'), pages: plant(), updatedAt: now() },
    { id: 't2', teacherId: T, title: '專題成果發表', look: look('note', 'plain'), pages: [
      pg('封面', [B.image(null, '', '放一張最能代表專題的照片'), B.text('', '組員有誰？每個人負責什麼？')], [st('star', 'head', 92, 50, 80, 10)]),
      pg('我們的問題', [B.text('', '你們想解決什麼問題？為什麼想做這個？'), B.head('動手過程', ''), B.image(null, '', '製作過程照片', 'half'), B.text('', '遇到什麼困難？怎麼解決？', 'half')]),
      pg('成果與心得', [B.image(null, '', '完成品照片'), B.text('', '做完之後，你學到什麼？', 'full', 'note')], [st('medal', 'head', 92, 50, 80)]) ], updatedAt: now() },
    { id: 't3', teacherId: T, title: '閱讀心得', look: look('lilac', 'kai'), pages: [
      pg('這本書', [B.image(null, '', '書封照片', 'half'), B.text('', '書名、作者，用一句話介紹它', 'half'), B.text('', '你最喜歡哪個角色？為什麼？')], [st('heart', 'head', 92, 50, 72, 8)]),
      pg('我想說', [B.text('', '如果你是主角，你會怎麼做？', 'full', 'note')]) ], updatedAt: now() },
  ];
  const full = {
    p1: 'seed', c1: '第一天，剛冒出來', t1: '這是一株綠豆，種在 200 毫升的小盆裡。\n我把它放在教室靠窗的位置，早上會曬到太陽。',
    t2: '我預測兩週後會長到約 10 公分，並長出四片葉子。',
    p2: 'seed', c2: '第一週：3 公分', p3: 'grow', c3: '第二週：14 公分', t3: '第一週只有一片小葉子，第二週長出三片大葉子。\n它長高了 11 公分，比我猜的還要高！',
    t4: '最意外的是它會往窗戶那邊彎。我把花盆轉過來，過兩天它又彎回去了。', t5: '我想種兩盆，一盆放窗邊、一盆放櫃子裡，比比看誰長得快。',
  };
  const classes = [
    { id: 'c1', name: '五年三班', teacherId: T, code: 'BEAN53', members: names.map((_, i) => 's' + i) },
    { id: 'c2', name: '週三閱讀社', teacherId: T, code: 'READ25', members: ['s1', 's2'] },
  ];
  const assignments = [
    { id: 'a1', classId: 'c1', title: '植物觀察日記', due: '2027-01-08', look: look('nature'), pages: templates[0].pages, createdAt: now() },
    { id: 'a2', classId: 'c2', title: '閱讀心得', due: '2027-01-13', look: look('lilac', 'kai'), pages: templates[2].pages, createdAt: now() },
  ];
  const w = (i, status, lk, pages, feedback = '') => ({ id: 'w' + i, studentId: 's' + i, classId: 'c1', assignmentId: 'a1', title: '植物觀察日記', status, feedback, look: lk, pages, updatedAt: now() });
  const some = keys => Object.fromEntries(keys.map(k => [k, full[k]]));
  const works = [
    w(0, 'doing', look('cream'), plant(some(['p1', 'c1', 't1', 't2']))),
    w(1, 'submitted', look('mint', 'hand', 'dash'), plant(full)),
    w(2, 'done', look('pastel', 'serif', 'line'), plant({ ...full, t1: '我把綠豆種在家裡的陽台。\n每天放學後固定澆水 30 毫升。' }), '你發現植物會往光的方向彎，觀察得很仔細！'),
    w(3, 'returned', look('sky'), plant(some(['p1', 't1', 't2', 'p2'])), '開頭寫得很清楚，再補上第二週的照片和比較就完成了。'),
    w(4, 'submitted', look('citrus', 'kai'), plant({ ...full, t1: '我選的是綠豆。\n因為生長快，兩週內就能看出變化。' })),
    w(5, 'todo', look('nature'), plant()),
    { id: 'w6', studentId: 's0', classId: null, assignmentId: null, title: '火山噴發實驗', status: 'doing', feedback: '', updatedAt: now(), look: look('pastel', 'hand', 'dash'), pages: [
      pg('實驗過程', [B.image('volcano', '小蘇打加醋，三秒就噴出來'), B.text('我用紙黏土做火山，裡面放一個小瓶子。', '', 'half'), B.text('下次想改變小蘇打的份量，比較噴發高度。', '', 'half', 'note')], [st('spark', 'head', 92, 50, 84)]) ] },
    ...['s1', 's2'].map((s, i) => ({ id: 'w' + (7 + i), studentId: s, classId: 'c2', assignmentId: 'a2', title: '閱讀心得', status: 'todo', feedback: '', look: look('lilac', 'kai'), pages: freshPages(templates[2].pages), updatedAt: now() })),
  ];
  works.forEach(x => { if (x.pages) x.pages = freshPages(x.pages); });
  return { v: 2, users, classes, templates, assignments, works, assets: {} };
}
