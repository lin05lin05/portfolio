/* 雲端版資料層：config.js 有填 Supabase 時，覆蓋 Store 的同名函式。 */
if (CONFIG.SUPABASE_URL.trim() && CONFIG.SUPABASE_KEY.trim()) {
  const URL_ = CONFIG.SUPABASE_URL.trim().replace(/\/(rest|auth|storage)\/v1.*$/, '').replace(/\/+$/, '');
  const BUCKET = 'folio-photos', full = new Map(), small = new Map();       // 照片：開啟作品時的原圖、列表用縮圖
  let sb, uidMe;
  const ok = r => { if (r.error) throw r.error; return r.data; };
  const rpc = async (f, a) => ok(await sb.rpc('folio_' + f, a));
  const T = t => sb.from('folio_' + t);
  const all = async (t, key = 'id') => { const out = []; for (let i = 0; ; i += 1000) { const d = ok(await T(t).select('*').order(key).range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } };
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
  const body = p => canon([p.title, p.blocks, p.stickers]);
  const toPage = p => ({ id: p.id, title: p.title, blocks: p.blocks, stickers: p.stickers, version: p.version, sort: p.sort });
  const fixTpl = p => ({ id: p.id || uid(), title: p.title || '', blocks: p.blocks || [], stickers: p.stickers || [] });
  const srcs = pages => pages.flatMap(p => p.blocks).filter(b => b.type === 'image' && b.src && b.src.includes('/')).map(b => b.src);
  const sm = p => p.replace(/\.jpg$/, '_s.jpg');
  const key = (k, id) => `folio-draft-${uidMe}-${k}-${id}`;

  Object.assign(Store, {
    cloud: true, at: 0,

    async open() {
      await new Promise((y, n) => { const s = document.createElement('script'); s.src = 'js/vendor/supabase.js'; s.onload = y; s.onerror = () => n(new Error('少了 js/vendor/supabase.js，請確認整個資料夾都有上傳')); document.head.append(s); });
      sb = supabase.createClient(URL_, CONFIG.SUPABASE_KEY.trim(), { auth: { storageKey: 'folio-auth', persistSession: true, detectSessionInUrl: false } });
      const { data } = await sb.auth.getSession();
      return data.session ? this.enter(data.session.user.id) : null;
    },
    async login(name, password) {
      const n = name.trim().toLowerCase(), { data, error } = await sb.auth.signInWithPassword({ email: n.includes('@') ? n : `${n}@${CONFIG.LOGIN_DOMAIN}`, password });
      if (error) throw /invalid login/i.test(error.message) ? new Error('帳號或密碼不正確') : error;
      return this.enter(data.user.id);
    },
    async enter(id) {
      const { error } = await sb.rpc('folio_ensure_profile');
      if (error) throw /find the function|does not exist/i.test(error.message) ? new Error('資料庫還沒設定好，請先在 Supabase 執行 setup.sql') : error;
      uidMe = id; await this.refresh(); return id;
    },
    async logout() { await sb.auth.signOut({ scope: 'local' }); location.reload(); },

    async refresh() {
      const [users, classes, members, templates, assignments, works, pages] = await Promise.all([all('profiles'), all('classes'), all('class_members', 'student_id'), all('templates'), all('assignments'), all('works'), all('pages')]);
      const by = new Map(); pages.sort((a, b) => a.sort - b.sort).forEach(p => by.set(p.work_id, [...(by.get(p.work_id) || []), toPage(p)]));
      const old = (a, b) => a.created_at < b.created_at ? -1 : 1, cls = new Map(assignments.map(a => [a.id, a.class_id]));
      this.db = {
        users: users.map(u => ({ id: u.id, name: u.name, username: u.username, role: u.role, mine: u.created_by === uidMe })),
        classes: classes.sort(old).map(c => ({ id: c.id, name: c.name, code: c.code, teacherId: c.teacher_id, members: members.filter(m => m.class_id === c.id).map(m => m.student_id) })),
        templates: templates.map(t => ({ id: t.id, teacherId: t.teacher_id, title: t.title, look: t.look, pages: t.pages.map(fixTpl), updatedAt: t.updated_at })),
        assignments: assignments.sort(old).map(a => ({ id: a.id, classId: a.class_id, title: a.title, due: a.due })),
        works: works.map(w => ({ id: w.id, studentId: w.student_id, classId: cls.get(w.assignment_id) || null, assignmentId: w.assignment_id, title: w.title, status: w.status, feedback: w.feedback, look: w.look, pages: by.get(w.id) || [], updatedAt: w.updated_at })).filter(w => w.pages.length),
        assets: {},
      };
      this.at = Date.now(); small.clear();
      const need = [...new Set([...this.db.works, ...this.db.templates].flatMap(d => srcs(d.pages.slice(0, 1))))];   // 列表只要第一頁的縮圖
      for (let i = 0; i < need.length; i += 200) { const part = need.slice(i, i + 200), { data } = await sb.storage.from(BUCKET).createSignedUrls(part.map(sm), 7200); (data || []).forEach((d, j) => d.signedUrl && small.set(part[j], d.signedUrl)); }
    },

    async createClass(_, name) { const c = ok(await T('classes').insert({ name }).select().single()); await this.refresh(); return c; },
    async joinClass(_, code) { const id = await rpc('join_class', { p_code: code }); await this.refresh(); return { cls: this.db.classes.find(c => c.id === id) }; },
    async removeMember(c, s) { ok(await T('class_members').delete().eq('class_id', c).eq('student_id', s)); await this.refresh(); },
    async createStudents(p_class, p_prefix, p_names, p_password) { const r = await rpc('create_students', { p_class, p_prefix, p_names, p_password, p_domain: CONFIG.LOGIN_DOMAIN }); await this.refresh(); return r; },
    async resetPassword(p_student, p_password) { await rpc('reset_password', { p_student, p_password }); },

    async _tpl(title, look, pages) { const t = ok(await T('templates').insert({ title, look, pages }).select().single()), d = { id: t.id, teacherId: uidMe, title, look, pages, updatedAt: t.updated_at }; this.db.templates.push(d); return d; },
    async createTemplate() { return this._tpl('新的模板', { theme: 'cream', font: 'plain', frame: 'none', acc: null }, [blankPage('第一頁')]); },
    async copyTemplate(id) { const t = this.db.templates.find(t => t.id === id); return this._tpl(t.title + '（副本）', clone(t.look), freshPages(t.pages)); },
    async deleteTemplate(id) { ok(await T('templates').delete().eq('id', id)); this.db.templates = this.db.templates.filter(t => t.id !== id); },
    async dispatch(p_template, p_class, p_title, due) { const id = await rpc('dispatch_template', { p_template, p_class, p_title, p_due: due || null }); await this.refresh(); return { id }; },

    async createWork() {
      const look = { theme: 'cream', font: 'plain', frame: 'none', acc: null }, w = ok(await T('works').insert({ title: '我的新作品', look }).select().single()), p = blankPage('首頁');
      ok(await T('pages').insert({ id: p.id, work_id: w.id, sort: 0, title: p.title, blocks: p.blocks, stickers: p.stickers }));
      const d = { id: w.id, studentId: uidMe, classId: null, assignmentId: null, title: w.title, status: w.status, feedback: '', look, pages: [{ ...p, version: 1, sort: 0 }], updatedAt: w.updated_at };
      this.db.works.push(d); return d;
    },
    async deleteWork(id) { ok(await T('works').delete().eq('id', id)); this.db.works = this.db.works.filter(w => w.id !== id); },
    async setStatus(id, status, feedback) {
      const w = this.db.works.find(w => w.id === id);
      if (w.studentId === uidMe) await rpc('submit_work', { p_work: id, p_undo: status === 'doing' });
      else await rpc('review_work', { p_work: id, p_status: status === w.status ? null : status, p_feedback: feedback ?? w.feedback });
      w.status = status; if (feedback != null) w.feedback = feedback; return w;
    },

    /* 只送有變動的頁面。true＝已存好；{conflict}＝別台裝置改過；'locked'；'offline' */
    async saveDoc(kind, src) {
      const doc = clone(src), b = this.db[kind].find(d => d.id === doc.id); if (!b) return 'locked';
      try {
        if (kind === 'templates') {
          if (canon([b.title, b.look, b.pages]) !== canon([doc.title, doc.look, doc.pages])) ok(await T('templates').update({ title: doc.title, look: doc.look, pages: doc.pages, updated_at: now() }).eq('id', doc.id));
          Object.assign(b, { title: doc.title, look: doc.look, pages: doc.pages }); return true;
        }
        if (b.title !== doc.title || canon(b.look) !== canon(doc.look)) {
          if (!ok(await T('works').update({ title: doc.title, look: doc.look }).eq('id', doc.id).select()).length) return 'locked';
          b.title = doc.title; b.look = doc.look;
        }
        for (let i = 0; i < doc.pages.length; i++) {
          const p = doc.pages[i]; let q = b.pages.find(q => q.id === p.id);
          if (!q) {
            const r = await T('pages').insert({ id: p.id, work_id: doc.id, sort: i, title: p.title, blocks: p.blocks, stickers: p.stickers });
            if (r.error && r.error.code !== '23505') throw r.error;                       // 23505：上次其實有存到，只是沒收到回覆
            b.pages.push({ ...clone(p), version: 1, sort: i }); continue;
          }
          if (body(q) !== body(p)) {
            const r = await sb.rpc('folio_save_page', { p_id: p.id, p_version: q.version, p_title: p.title, p_blocks: p.blocks, p_stickers: p.stickers });
            if (r.error && /version_conflict/.test(r.error.message)) {
              const s = toPage(ok(await T('pages').select('*').eq('id', p.id).single())); Object.assign(q, clone(s));
              if (body(s) !== body(p)) return { conflict: p.id, server: s };
            } else { q.version = ok(r); Object.assign(q, { title: p.title, blocks: p.blocks, stickers: p.stickers }); if (b.status === 'todo') b.status = 'doing'; }
          }
          if (q.sort !== i) { ok(await T('pages').update({ sort: i }).eq('id', p.id)); q.sort = i; }
        }
        for (const q of b.pages.filter(q => !doc.pages.some(p => p.id === q.id))) { ok(await T('pages').delete().eq('id', q.id)); b.pages = b.pages.filter(x => x !== q); }
        b.pages.sort((x, y) => x.sort - y.sort); return true;
      } catch (e) { return /現在不能編輯|row-level security/.test(e?.message || '') ? 'locked' : 'offline'; }
    },

    /* 斷線保險：編輯中的內容先放在這台裝置，存上雲端後就清掉 */
    draft(kind, doc) { try { const b = this.db[kind].find(d => d.id === doc.id); localStorage.setItem(key(kind, doc.id), JSON.stringify({ title: doc.title, look: doc.look, pages: doc.pages, ver: Object.fromEntries((b?.pages || []).map(p => [p.id, p.version])) })); } catch { /* 空間不足就略過 */ } },
    dropDraft(kind, id) { try { localStorage.removeItem(key(kind, id)); } catch { /* 略過 */ } },
    takeDraft(kind, d) {
      let x; try { x = JSON.parse(localStorage.getItem(key(kind, d.id))); } catch { return false; } if (!x) return false;
      if (canon([x.title, x.look, x.pages.map(body)]) === canon([d.title, d.look, d.pages.map(body)])) { this.dropDraft(kind, d.id); return false; }
      const extra = [], pages = x.pages.map(p => { const s = d.pages.find(q => q.id === p.id); if (!s || s.version === x.ver[p.id] || body(s) === body(p)) return p; const m = freshPages([p])[0]; m.title += '（這台裝置的版本）'; extra.push(m); return s; });
      const known = d.pages.filter(s => !(s.id in x.ver) && kind === 'works' && !pages.some(p => p.id === s.id));      // 別台裝置新增的頁面要留著
      Object.assign(d, { title: x.title, look: x.look, pages: [...pages, ...known, ...extra] }); return true;
    },

    async addAsset(dataUrl) {
      const blob = await (await fetch(dataUrl)).blob(), path = `${uidMe}/${uid()}.jpg`, st = sb.storage.from(BUCKET), o = { contentType: 'image/jpeg', cacheControl: '31536000' };
      const tiny = await (await fetch(await shrink(blob, 400))).blob();
      ok(await st.upload(path, blob, o)); ok(await st.upload(sm(path), tiny, o)); ok(await T('assets').insert({ path, bytes: blob.size + tiny.size }));
      full.set(path, URL.createObjectURL(blob)); small.set(path, URL.createObjectURL(tiny)); return path;
    },
    async openDoc(doc) {                              // 下載成本機網址：輸出圖片時才不會被瀏覽器擋下
      const miss = [...new Set(srcs(doc.pages))].filter(p => !full.has(p)); if (!miss.length) return;
      const r = await Promise.all(miss.map(async p => { const { data } = await sb.storage.from(BUCKET).download(p); if (data) full.set(p, URL.createObjectURL(data)); return !!data; }));
      if (r.includes(false)) toast('有照片沒有載入成功，請重新打開這份作品');
    },
    assetUrl(id, s) { return ART[id] || (s ? small.get(id) || full.get(id) : full.get(id) || small.get(id)) || ''; },
  });
}
