/* 把一個頁面畫成 HTML。編輯、預覽、縮圖、匯出都用這一支，所以看到的就是匯出的。 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lookOf = l => { const t = THEMES.find(t => t.id === l.theme) || THEMES[0], f = FONTS.find(f => f.id === l.font) || FONTS[0]; return { ...t, acc: l.acc || t.acc, font: f.css, frame: l.frame }; };
const lookCss = l => { const t = lookOf(l); return `--pbg:${t.bg};--pcard:${t.card};--pfg:${t.ink};--pacc:${t.acc};--pline:${t.line};--pfont:${esc(t.font)}`; };

/* o: { edit, tpl(模板模式), sel(選取的區塊 id), stk(選取的貼紙 id) } */
function sheetHTML(doc, page, o = {}) {
  const t = lookOf(doc.look), ed = o.edit;
  const area = (cls, val, hint, attr) => ed
    ? `<textarea class="${cls}" rows="1" placeholder="${esc(hint)}" ${attr}>${esc(val)}</textarea>`
    : `<div class="${cls}${val ? '' : ' hint'}">${esc(val || (o.tpl ? hint : ''))}</div>`;
  const stick = on => page.stickers.filter(s => s.on === on && STICKERS[s.k]).map(s =>
    `<div class="stk${o.stk === s.id ? ' on' : ''}" data-s="${s.id}" ${ed ? `tabindex="0" role="button" aria-label="貼紙：${STICKERS[s.k][0]}"` : ''} style="left:${+s.x}%;top:${+s.y}%;width:${+s.s}px;height:${+s.s}px"><img alt="" draggable="false" data-r="${+s.r}" style="transform:rotate(${+s.r}deg)" src="${STICKERS[s.k][1]}">${o.stk === s.id ? `<span class="sbar">${[['s-small', 'minus', '縮小'], ['s-big', 'plus', '放大'], ['s-rot', 'rot', '旋轉'], ['s-del', 'trash', '刪除貼紙']].map(b => `<button data-act="${b[0]}" aria-label="${b[2]}" title="${b[2]}">${ic(b[1])}</button>`).join('')}</span>` : ''}</div>`).join('');
  const block = b => {
    let inner;
    if (b.type === 'head') inner = area('bh', b.text, b.hint || '小標題', `data-f="text" aria-label="小標題"`);
    else if (b.type === 'text') inner = area(`bt z-${b.size} a-${b.align}`, b.text, b.hint, `data-f="text" aria-label="文字內容"`);
    else {
      const src = b.src && Store.assetUrl(b.src, o.small);
      inner = src ? `<img class="ph-img"${o.small ? ' loading="lazy"' : ''} alt="${esc(b.cap || '作品照片')}" src="${esc(src)}">`
        : `<div class="drop"><b>${esc(b.hint || '放一張照片')}</b>${ed ? `<span><button data-act="pick">${ic('image')}選照片</button><button data-act="shoot">${ic('camera')}拍照</button></span>` : ''}</div>`;
      if (ed || b.cap) inner += area('cap', b.cap, '加上照片說明', `data-f="cap" aria-label="照片說明"`);
    }
    if (ed && o.tpl && b.type !== 'head') inner += `<label class="hintin">給學生的提示<input data-f="hint" value="${esc(b.hint)}"></label>`;
    const on = ed && o.sel === b.id;
    return `<section class="b ${b.type} ${b.w} bx-${b.box || 'plain'}${on ? ' on' : ''}" data-b="${b.id}">${on ? barHTML(b) : ''}${inner}${stick(b.id)}</section>`;
  };
  return `<article class="sheet p-${t.pat} f-${t.frame}" style="${lookCss(doc.look)}"><header class="phd" data-b="head">${ed
    ? `<textarea class="ptitle" rows="1" data-f="ptitle" aria-label="頁面標題" placeholder="頁面標題">${esc(page.title)}</textarea>` : `<div class="ptitle">${esc(page.title)}</div>`}${stick('head')}</header>
    <div class="bl">${page.blocks.map(block).join('')}</div></article>`;
}
function barHTML(b) {
  const btn = (a, i, t) => `<button data-act="${a}" aria-label="${t}" title="${t}">${ic(i)}</button>`;
  return `<div class="bbar">${btn('b-up', 'up', '往上移')}${btn('b-down', 'down', '往下移')}${b.type !== 'head' ? btn('b-w', b.w === 'half' ? 'full' : 'half', b.w === 'half' ? '變成整排' : '變成半排') + btn('b-box', 'style', '換卡片樣式') : ''}${b.type === 'text' ? btn('b-size', 'size', '換字的大小') + btn('b-align', 'align', '換對齊') : ''}${b.type === 'image' && b.src ? btn('pick', 'image', '換一張照片') : ''}${btn('b-del', 'trash', '刪除')}</div>`;
}
const thumb = doc => `<div class="thumb" inert aria-hidden="true"><div>${sheetHTML(doc, doc.pages[0], { tpl: true, small: true })}</div></div>`;
