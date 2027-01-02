/* 首頁、老師後台、學生作品、預覽、對話框 */
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="3" width="18" height="23" rx="2.5" fill="#C9B79C"/><rect x="5" y="7" width="18" height="22" rx="2.5" fill="#3F5B50"/><path d="M10 14h8M10 19h8M10 24h5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>';
const app = document.getElementById('app'), layer = document.getElementById('layer');
const UI = { me: 'teacher', tab: 'class', cls: null, asg: null, view: 'works' };
const STATUS = { todo: '還沒開始', doing: '製作中', submitted: '已繳交', returned: '修改中', done: '已完成' };
const me = () => Store.db.users.find(u => u.id === UI.me), user = id => Store.db.users.find(u => u.id === id) || { name: '（已離開）', username: '' };
const VERSION = '1.2';
/* 網站介面字體改成圓潤粉圓（學生作品裡自己選的字體不受影響） */
document.head.insertAdjacentHTML('beforeend', '<style>body{font-family:"Huninn","Noto Sans TC",sans-serif} button,input,textarea,select{font-family:inherit}</style>');
const siteUrl = () => location.href.split('#')[0];
const chip = s => `<span class="chip c-${s}">${STATUS[s]}</span>`;
const day = d => { if (!d) return '不限時間'; const [, m, x] = d.split('-'); return `${+m} 月 ${+x} 日前`; };
let tt; const toast = m => { const t = document.getElementById('toast'); t.textContent = m; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 3200); };

function topbar() {
  return `<header class="top"><b class="logo">${LOGO}拾頁作品集</b>${Store.cloud ? `<span class="who">${esc(me().name)}<button class="btn soft" data-act="logout">登出</button></span>` : `<label class="who">示範身分<select id="who">${Store.db.users.map(u => `<option value="${u.id}" ${u.id === UI.me ? 'selected' : ''}>${esc(u.name)}${u.role === 'teacher' ? '' : '（學生）'}</option>`).join('')}</select></label>`}</header>`;
}
function home() { me().role === 'teacher' ? teacher() : student(); scrollTo(0, 0); }

function teacher() {
  const D = Store.db, cs = D.classes.filter(c => c.teacherId === UI.me), c = cs.find(c => c.id === UI.cls) || cs[0];
  let body;
  if (UI.tab === 'tpl') {
    body = `<div class="bar"><h1>我的模板</h1><button class="btn" data-act="t-new">${ic('plus')}新增模板</button></div><div class="cards">${D.templates.filter(t => t.teacherId === UI.me).map(t => `<article class="card"><button class="open" data-act="t-edit" data-id="${t.id}" aria-label="編輯 ${esc(t.title)}">${thumb(t)}</button><h2>${esc(t.title)}</h2><p>${t.pages.length} 頁・${progress(t)[1]} 個填寫格</p><div class="row"><button class="btn" data-act="dispatch" data-id="${t.id}">${ic('send')}派發</button><button class="iconb" data-act="t-copy" data-id="${t.id}" aria-label="複製模板" title="複製模板">${ic('copy')}</button><button class="iconb" data-act="t-del" data-id="${t.id}" aria-label="刪除模板" title="刪除模板">${ic('trash')}</button></div></article>`).join('')}</div>`;
  } else if (!c) {
    body = `<div class="empty"><h1>先建立第一個班級</h1><p>建立班級後，到「學生」頁籤一次建立整班的帳號，再派發模板即可。</p><button class="btn" data-act="c-new">${ic('plus')}新增班級</button></div>`;
  } else if (UI.tab === 'stu') {
    body = `<div class="bar"><h1><select id="cls" aria-label="選擇班級">${cs.map(x => `<option value="${x.id}" ${x === c ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></h1><span class="row">${c.members.some(id => user(id).mine) ? '<button class="btn soft" data-act="s-all">全班重設密碼</button>' : ''}<button class="btn" data-act="s-new">${ic('plus')}建立學生帳號</button></span></div>
      <p class="tip">學生的帳號和密碼只有老師看得到。忘記密碼時，按「重設密碼」會產生新密碼，並同步更新這裡的顯示。</p>
      ${c.members.length ? `<ul class="list">${c.members.map(user).sort((a, b) => a.username.localeCompare(b.username)).map(u => `<li><b>${esc(u.name)}</b><span>${esc(u.username)}</span>${u.mine ? `<span>密碼：${esc(u.pw || '未記錄')}</span>` : ''}<span class="row"><button class="btn soft" data-act="s-copy1" data-id="${u.id}">${ic('copy')}複製</button>${u.mine ? `<button class="btn soft" data-act="s-pw" data-id="${u.id}">重設密碼</button>` : ''}<button class="btn soft" data-act="s-out" data-id="${u.id}">移出班級</button></span></li>`).join('')}</ul>` : '<div class="empty"><p>這個班還沒有學生。點右上角「建立學生帳號」，一次建立整班的帳號。</p></div>'}`;
  } else {
    const as = D.assignments.filter(a => a.classId === c.id), a = as.find(a => a.id === UI.asg) || as.at(-1), ws = a ? c.members.map(s => D.works.find(w => w.assignmentId === a.id && w.studentId === s)).filter(Boolean) : [];
    const n = ws.filter(w => ['submitted', 'done'].includes(w.status)).length;
    body = `<div class="bar"><h1><select id="cls" aria-label="選擇班級">${cs.map(x => `<option value="${x.id}" ${x === c ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></h1><span class="row">${Store.cloud ? '<button class="btn soft" data-act="reload">重新整理</button>' : ''}<button class="btn soft" data-act="c-new">${ic('plus')}新增班級</button></span></div>
      <p class="tip">班上共 ${c.members.length} 位學生。作業由老師派發，每位學生各有一份可以編輯的作品。</p>
      ${a ? `<div class="bar"><label class="asg">作業<select id="asg">${as.map(x => `<option value="${x.id}" ${x === a ? 'selected' : ''}>${esc(x.title)}（${day(x.due)}）</option>`).join('')}</select></label><div class="meter" role="img" aria-label="${ws.length} 人中有 ${n} 人繳交"><span>${n} / ${ws.length} 人已交</span><i><b style="width:${ws.length ? n / ws.length * 100 : 0}%"></b></i></div></div>
      ${ws.length ? `<div class="cards small">${ws.map(w => { const [k, m] = progress(w); return `<article class="card"><button class="open" data-act="review" data-id="${w.id}" aria-label="查看 ${esc(user(w.studentId).name)} 的作品">${thumb(w)}</button><div class="row sb"><h2>${esc(user(w.studentId).name)}</h2>${chip(w.status)}</div><p>完成 ${k} / ${m} 格</p>${w.trashed ? '<p class="say">學生已丟進垃圾桶</p>' : ''}</article>`; }).join('')}</div>` : '<div class="empty"><p>班上還沒有學生。到「學生」頁籤建立帳號，派發的作業就會自動發給他們。</p></div>'}` : `<div class="empty"><p>這個班還沒有作業，請選一份模板派發。</p><button class="btn" data-act="nav" data-v="tpl">去選模板</button></div>`}`;
  }
  app.innerHTML = topbar() + `<main class="wrap"><nav class="nav">${[['class', '班級與作品'], ['stu', '學生'], ['tpl', '模板']].map(x => `<button data-act="nav" data-v="${x[0]}" ${UI.tab === x[0] ? 'aria-current="page"' : ''}>${x[1]}</button>`).join('')}</nav>${body}${foot}</main>`;
}
const foot = `<footer class="foot">${Store.cloud ? '' : '這是示範版：人物與作品都是虛構的，資料只存在你這台裝置的瀏覽器。<button data-act="reset">還原示範資料</button>'}版本 ${VERSION}</footer>`;

function student() {
  const D = Store.db, mine = D.works.filter(w => w.studentId === UI.me), live = mine.filter(w => !w.trashed), bin = mine.filter(w => w.trashed), list = UI.view === 'trash' ? bin : live;
  const card = w => {
    const a = D.assignments.find(a => a.id === w.assignmentId), [k, m] = progress(w), lock = ['submitted', 'done'].includes(w.status), gone = !!w.trashed;
    return `<article class="card"><button class="open" data-act="${lock || gone ? 'look' : 'w-edit'}" data-id="${w.id}" aria-label="打開 ${esc(w.title)}">${thumb(w)}</button><div class="row sb"><h2>${esc(w.title)}</h2>${chip(w.status)}</div><p>${a ? `${day(a.due)}・完成 ${k} / ${m} 格` : ''}</p>${w.feedback ? `<p class="say"><b>老師回饋</b>${esc(w.feedback)}</p>` : ''}<div class="row">${gone ? `<button class="btn" data-act="w-restore" data-id="${w.id}">${ic('undo')}復原</button>` : lock ? `<button class="btn soft" data-act="look" data-id="${w.id}">${ic('eye')}看作品</button>${w.status === 'submitted' ? `<button class="btn soft" data-act="takeback" data-id="${w.id}">收回修改</button>` : ''}` : `<button class="btn" data-act="w-edit" data-id="${w.id}">${w.status === 'todo' ? '開始製作' : '繼續編輯'}</button>`}${gone ? '' : `<button class="iconb" data-act="w-trash" data-id="${w.id}" aria-label="丟進垃圾桶" title="丟進垃圾桶">${ic('trash')}</button>`}</div></article>`;
  };
  app.innerHTML = topbar() + `<main class="wrap"><div class="bar"><h1>${esc(me().name)}的作品</h1></div>
    <nav class="nav"><button data-act="sv" data-v="works" ${UI.view === 'works' ? 'aria-current="page"' : ''}>我的作品</button><button data-act="sv" data-v="trash" ${UI.view === 'trash' ? 'aria-current="page"' : ''}>垃圾桶（${bin.length}）</button></nav>
    <div class="cards">${list.map(card).join('') || `<div class="empty"><p>${UI.view === 'trash' ? '垃圾桶是空的' : '還沒有作品。老師派發作業後，就會出現在這裡。'}</p></div>`}</div>
    <p class="tip">${UI.view === 'trash' ? '丟進垃圾桶的作品可以按「復原」拿回來。' : '作品丟進垃圾桶後，可以在垃圾桶裡復原。'}</p>${foot}</main>`;
}

/* 登入畫面（接上 Supabase 後才會出現） */
function loginView(msg = '') {
  app.innerHTML = `<main class="login"><form id="loginf"><b class="logo">${LOGO}拾頁作品集</b><label>帳號<input id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>密碼<input id="lp" type="password" autocomplete="current-password" required></label><p id="lerr" role="alert">${esc(msg)}</p><button class="btn">登入</button><small>忘記帳號或密碼，請問老師。版本 ${VERSION}</small></form></main>`;
  document.getElementById('lu').focus();
}
const errMsg = e => /fetch|network|load failed/i.test(e?.message || '') ? '連不上網路，請稍後再試' : e?.message || '沒有成功，請再試一次';

/* 對話框 */
let back; function shut() { layer.innerHTML = ''; document.body.classList.remove('lock'); back?.isConnected && back.focus(); }
function show(html) { back = document.activeElement; layer.innerHTML = html; document.body.classList.add('lock'); (layer.querySelector('input,select,textarea') || layer.querySelector('button'))?.focus(); }
function dialog(title, body, ok, fn) {
  show(`<div class="veil"><form class="dlg" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}<div class="row end"><button type="button" class="btn soft" data-act="shut">取消</button><button class="btn">${ok}</button></div></form></div>`);
  layer.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); shut(); try { await fn(d); } catch (x) { toast(errMsg(x)); } };
}

/* 預覽網頁（老師批閱也用同一個畫面） */
let PV; async function openPreview(doc, o = {}) { if (Store.openDoc) { doc = clone(doc); await Store.openDoc(doc); } PV = { doc, pi: 0, phone: false, ...o }; show('<div class="pv" role="dialog" aria-modal="true" aria-label="預覽網頁"></div>'); drawPreview(); }
function drawPreview() {
  const { doc, pi, phone, review, tpl } = PV, el = layer.querySelector('.pv'), old = el.querySelector('#fbk')?.value; el.style.cssText = lookCss(doc.look);
  el.innerHTML = `<div class="pvtop"><button class="btn soft" data-act="shut">${ic('back')}${review ? '回到班級' : '結束預覽'}</button><div class="seg"><button data-act="pv-pc" aria-pressed="${!phone}">電腦</button><button data-act="pv-ph" aria-pressed="${phone}">手機</button></div><button class="btn soft" data-act="pv-ex" aria-label="輸出圖片">${ic('out')}<i>輸出圖片</i></button></div>
    <div class="pvbody"><div class="site${phone ? ' phone' : ''}"><div class="snav"><b>${esc(doc.title)}</b><nav>${doc.pages.map((p, i) => `<button data-act="pv-pg" data-i="${i}" ${i === pi ? 'aria-current="page"' : ''}>${esc(p.title || '未命名')}</button>`).join('')}</nav></div>${sheetHTML(doc, doc.pages[pi], { tpl })}</div>
    ${review ? `<aside class="rev"><h2>${esc(user(doc.studentId).name)}</h2>${chip(doc.status)}<label for="fbk">給學生的回饋</label><textarea id="fbk" rows="4" placeholder="寫下回饋或建議">${esc(old ?? doc.feedback)}</textarea>${doc.status === 'submitted' ? `<button class="btn" data-act="r-done">完成批閱</button><button class="btn soft" data-act="r-back">退回修改</button>` : `<button class="btn soft" data-act="r-say">儲存留言</button>`}</aside>` : ''}</div>`;
}

/* 輸出圖片 */
let EX; function openExport(doc, pi) {
  EX = { doc, pi, all: false, type: 'image/png' };
  show(`<div class="veil"><div class="dlg exd" role="dialog" aria-modal="true" aria-label="輸出成圖片"><h2>輸出成圖片</h2><div class="row"><div class="seg"><button data-act="ex-one" aria-pressed="true">這一頁</button><button data-act="ex-all" aria-pressed="false">整份作品（長圖）</button></div><div class="seg"><button data-act="ex-png" aria-pressed="true">PNG</button><button data-act="ex-jpg" aria-pressed="false">JPG</button></div></div><div class="exv" id="exv"></div><p class="tip">手機也可以長按圖片儲存。</p><div class="row end"><button class="btn soft" data-act="ex-shut">關閉</button><button class="btn" id="exsave" data-act="ex-save">${ic('out')}下載圖片</button></div></div></div>`); drawExport();
}
async function drawExport() {
  const v = document.getElementById('exv'), my = EX.job = {}; EX.blob = null; document.getElementById('exsave').disabled = true;
  for (const [a, on] of [['ex-one', !EX.all], ['ex-all', EX.all], ['ex-png', EX.type === 'image/png'], ['ex-jpg', EX.type !== 'image/png']]) layer.querySelector(`[data-act="${a}"]`).setAttribute('aria-pressed', on);
  v.textContent = '正在產生圖片…';
  try {
    const b = await exportImage(EX.doc, EX.all ? EX.doc.pages : [EX.doc.pages[EX.pi]], EX.type); if (EX.job !== my || !v.isConnected) return;
    EX.blob = b; const r = new FileReader(); r.onload = () => { if (EX.job === my) { v.innerHTML = '<img alt="輸出的圖片">'; v.firstChild.src = r.result; document.getElementById('exsave').disabled = false; } }; r.readAsDataURL(b);
  } catch { v.textContent = '這次沒有成功，換成「這一頁」或 JPG 再試一次。'; }
}

const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); toast(m); } catch { toast('請手動抄下：' + t); } };
const go = async p => { await p; home(); };
const creds = (rows, pw) => { const t = [`網站：${siteUrl()}`, '', ...rows.map(r => `${r.name}　帳號：${r.username}　密碼：${pw}`)].join('\n'); show(`<div class="veil"><div class="dlg" role="dialog" aria-modal="true" aria-label="帳號清單"><h2>帳號與密碼（${rows.length} 位）</h2><p>關閉後就不會再顯示密碼，請先複製保存。</p><textarea id="credt" rows="8" readonly>${esc(t)}</textarea><div class="row end"><button class="btn soft" data-act="shut">關閉</button><button class="btn" data-act="s-copy">${ic('copy')}複製清單</button></div></div></div>`); };
const ACT = {
  logout: () => Store.logout(), reload: async () => { await Store.refresh(); home(); toast('已更新'); },
  's-new': () => { const c = curClass(); dialog(`在「${c.name}」建立學生帳號`, `<label>學生姓名（每行一位）<textarea name="names" rows="6" required placeholder="王小明\n李小華"></textarea></label><label>帳號開頭<input name="prefix" required pattern="[A-Za-z0-9._\\-]{2,20}" autocapitalize="none" autocomplete="off" placeholder="例如 c503，會變成 c50301、c50302"></label><label>共用密碼（至少 6 個字）<input name="pw" required minlength="6" autocomplete="off"></label>`, '建立', async d => { const r = await Store.createStudents(c.id, d.prefix.trim(), d.names.split('\n').map(s => s.trim()).filter(Boolean), d.pw); home(); creds(r, d.pw); }); },
  's-copy': () => copy(document.getElementById('credt').value, '清單已複製'),
  's-pw': async e => { const u = user(e.dataset.id), pw = newPw(); await Store.resetPassword(u.id, pw); creds([u], pw); home(); },
  's-all': () => { const c = curClass(), ids = c.members.map(user).filter(u => u.mine); dialog('全班重設密碼？', `<p>會替班上 ${ids.length} 位學生產生新密碼，舊密碼立刻失效。</p>`, '重設', async () => { const pw = newPw(); for (const u of ids) await Store.resetPassword(u.id, pw); creds(ids, pw); home(); }); },
  's-copy1': async e => { const u = user(e.dataset.id); if (!u.mine) return copy(`${u.name}　帳號：${u.username}\n網站：${siteUrl()}`, '已複製'); copy(`${u.name}　帳號：${u.username}　密碼：${u.pw || '未記錄'}\n網站：${siteUrl()}`, '已複製姓名、帳號、密碼和網址'); },
  's-out': e => { const c = curClass(); dialog('移出班級？', `<p>「${esc(user(e.dataset.id).name)}」之後不會再收到這個班的作業。帳號和作品不會刪除。</p>`, '移出', () => go(Store.removeMember(c.id, e.dataset.id))); },
  shut, 'ex-shut': () => shut(),
  nav: e => { UI.tab = e.dataset.v; home(); },
  sv: e => { UI.view = e.dataset.v; home(); },
  'c-new': () => dialog('新增班級', '<label>班級名稱<input name="name" required maxlength="20" placeholder="例如：六年一班"></label>', '建立', async d => { const c = await Store.createClass(UI.me, d.name.trim() || '新班級'); UI.cls = c.id; UI.asg = null; home(); toast('班級已建立'); }),
  't-new': async () => Ed.start('templates', (await Store.createTemplate(UI.me)).id), 't-edit': e => Ed.start('templates', e.dataset.id), 't-copy': e => go(Store.copyTemplate(e.dataset.id)),
  't-del': e => dialog('刪除這份模板？', '<p>已經派發出去的作業不會受影響。</p>', '刪除', () => go(Store.deleteTemplate(e.dataset.id))),
  dispatch: async e => { if (Ed.doc && !await Ed.flush()) return toast('模板還沒存好，請確認網路後再派發'); const t = Store.db.templates.find(t => t.id === e.dataset.id), cs = Store.db.classes.filter(c => c.teacherId === UI.me); if (!cs.length) return toast('請先到「班級與作品」建立班級');
    dialog('派發給全班', `<label>班級<select name="cls">${cs.map(c => `<option value="${c.id}">${esc(c.name)}（${c.members.length} 人）</option>`).join('')}</select></label><label>作業名稱<input name="title" required maxlength="40" value="${esc(t.title)}"></label><label>繳交日期<input type="date" name="due"></label><p>每位學生會拿到自己的一份，之後加入班級的學生也會自動補發。</p>`, '派發', async d => { const a = await Store.dispatch(t.id, d.cls, d.title, d.due); Ed.doc = null; Object.assign(UI, { tab: 'class', cls: d.cls, asg: a.id }); home(); toast('派發完成，每位學生都有獨立的一份'); }); },
  review: e => openPreview(Store.db.works.find(w => w.id === e.dataset.id), { review: true }), look: e => openPreview(Store.db.works.find(w => w.id === e.dataset.id)),
  'r-done': () => mark('done', '批閱完成'), 'r-back': () => mark('returned', '已退回，學生可以繼續修改'), 'r-say': () => mark(PV.doc.status, '回饋已儲存'),
  'pv-pc': () => { PV.phone = false; drawPreview(); }, 'pv-ph': () => { PV.phone = true; drawPreview(); }, 'pv-pg': e => { PV.pi = +e.dataset.i; drawPreview(); layer.querySelector('.pvbody').scrollTop = 0; }, 'pv-ex': () => openExport(PV.doc, PV.pi),
  'ex-one': () => { EX.all = false; drawExport(); }, 'ex-all': () => { EX.all = true; drawExport(); }, 'ex-png': () => { EX.type = 'image/png'; drawExport(); }, 'ex-jpg': () => { EX.type = 'image/jpeg'; drawExport(); },
  'ex-save': async () => { if (EX.blob) toast(await saveFile(EX.blob, `${EX.doc.title.replace(/[\\/:*?"<>|]/g, '')}.${EX.type === 'image/png' ? 'png' : 'jpg'}`) ? '圖片已儲存' : '沒有下載成功，可以長按或右鍵圖片另存'); },
  'w-edit': e => Ed.start('works', e.dataset.id),
  'w-trash': e => dialog('丟進垃圾桶？', '<p>作品會移到垃圾桶，之後可以隨時復原。</p>', '丟進垃圾桶', () => go(Store.trashWork(e.dataset.id, true).then(() => toast('已丟進垃圾桶')))),
  'w-restore': e => go(Store.trashWork(e.dataset.id, false).then(() => toast('已復原'))),
  takeback: e => go(Store.setStatus(e.dataset.id, 'doing')),
  reset: () => dialog('還原示範資料？', '<p>你在這裡做的修改會全部清掉。</p>', '還原', async () => { await Store.reset(); UI.cls = UI.asg = null; home(); }),
};
const curClass = () => Store.db.classes.find(c => c.id === UI.cls) || Store.db.classes.find(c => c.teacherId === UI.me);
/* 產生易讀的隨機密碼（去掉容易混淆的 0 O 1 l I） */
const newPw = () => { const s = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from({ length: 8 }, () => s[Math.floor(Math.random() * s.length)]).join(''); };
const mark = async (s, m) => { await Store.setStatus(PV.doc.id, s, layer.querySelector('#fbk').value.trim()); shut(); home(); toast(m); };
const run = async f => { try { await f(); } catch (x) { toast(errMsg(x)); } };

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act; if (Ed.doc && !layer.contains(b) && Ed.act(a, b)) return; if (ACT[a]) run(() => ACT[a](b)); });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'who') { UI.me = t.value; UI.tab = 'class'; UI.view = 'works'; home(); } if (t.id === 'cls') { UI.cls = t.value; UI.asg = null; home(); } if (t.id === 'asg') { UI.asg = t.value; home(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && layer.firstChild) shut(); if (e.key === 'Tab' && layer.firstChild) { const f = [...layer.querySelectorAll('button:not(:disabled),input,select,textarea')], a = e.shiftKey ? f[0] : f.at(-1); if (document.activeElement === a) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); } } });

document.addEventListener('submit', async e => {
  if (e.target.id !== 'loginf') return; e.preventDefault(); const b = e.target.querySelector('.btn'); b.disabled = true; b.textContent = '登入中…';
  try { UI.me = await Store.login(document.getElementById('lu').value, document.getElementById('lp').value); home(); } catch (x) { loginView(errMsg(x)); }
});
/* 切回這個分頁時更新資料（編輯中不動） */
document.addEventListener('visibilitychange', () => { if (!document.hidden && Store.cloud && Store.db && !Ed.doc && !layer.firstChild && Date.now() - Store.at > 3e4 && !document.activeElement?.matches('input,textarea')) run(async () => { await Store.refresh(); home(); }); });
Store.open().then(id => { if (Store.cloud) { if (!id) return loginView(); UI.me = id; } home(); }).catch(x => Store.cloud ? loginView(errMsg(x)) : app.textContent = '開啟失敗，請重新整理');
