/* 風格主題、字體、配色、貼紙、示範插圖。想加新主題或貼紙，只改這個檔案。 */
const THEMES = [
  { id:'cream',  name:'暖杏米', bg:'#F3EDE2', card:'#FFFDF9', ink:'#3D3730', acc:'#DCC7A1', line:'#E2D8C6', pat:'none' },
  { id:'pastel', name:'霧玫瑰', bg:'#F2E7E4', card:'#FFFCFB', ink:'#43363A', acc:'#D9B5B0', line:'#E4D2CE', pat:'none' },
  { id:'nature', name:'苔綠',   bg:'#E8EBE0', card:'#FCFDF9', ink:'#343B30', acc:'#B4C2A0', line:'#D3DAC7', pat:'none' },
  { id:'note',   name:'筆記紙', bg:'#FFFFFF', card:'#FFFFFF', ink:'#33363A', acc:'#E3DCCB', line:'#E9EAEB', pat:'grid' },
  { id:'mint',   name:'青瓷',   bg:'#E3ECE8', card:'#FBFDFC', ink:'#2F3E3A', acc:'#A3C2B7', line:'#CBDAD4', pat:'dots' },
  { id:'sky',    name:'霧藍',   bg:'#E5EBF0', card:'#FCFDFE', ink:'#323C47', acc:'#ABC0D1', line:'#CEDAE3', pat:'none' },
  { id:'lilac',  name:'藕紫',   bg:'#EBE7EE', card:'#FDFCFE', ink:'#3E3946', acc:'#C2B6CD', line:'#D9D2DF', pat:'lines' },
  { id:'citrus', name:'陶土',   bg:'#F2E6DC', card:'#FFFCFA', ink:'#44362D', acc:'#DBAE90', line:'#E5D3C5', pat:'none' },
];
const ACCENTS = ['#DCC7A1','#D9B5B0','#DBAE90','#B4C2A0','#A3C2B7','#ABC0D1','#C2B6CD','#C9C2B8'];
const FONTS = [
  { id:'plain', name:'俐落黑體', css:'"Noto Sans TC"' },
  { id:'serif', name:'雅緻明體', css:'"Noto Serif TC"' },
  { id:'kai',   name:'書寫楷體', css:'"LXGW WenKai TC"' },
  { id:'hand',  name:'手寫筆記', css:'Iansui' },
  { id:'round', name:'圓潤粉圓', css:'Huninn' },
];
const FRAMES = [ {id:'none',name:'無邊框'}, {id:'line',name:'細線框'}, {id:'dash',name:'縫線框'}, {id:'thick',name:'粗彩框'} ];

const svg = (inner, w=100, h=100) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
const petals = (n,c) => Array.from({length:n},(_,i)=>`<ellipse cx="50" cy="25" rx="14" ry="20" fill="${c}" transform="rotate(${i*360/n} 50 50)"/>`).join('');
const STICKERS = {
  star:   ['星星', svg('<path d="M50 8l12 27 29 3-22 20 7 30-26-16-26 16 7-30L9 38l29-3z" fill="#D9B56C" stroke="#D9B56C" stroke-width="8" stroke-linejoin="round"/>')],
  heart:  ['愛心', svg('<path d="M50 86C10 58 10 18 34 18c9 0 14 6 16 12 2-6 7-12 16-12 24 0 24 40-16 68z" fill="#C98B87"/><path d="M27 32q3-7 10-7" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>')],
  flower: ['小花', svg(petals(6,'#D9ABA6')+'<circle cx="50" cy="50" r="13" fill="#DDBE7C"/>')],
  daisy:  ['雛菊', svg(petals(8,'#FFFFFF').replace(/\/>/g,' stroke="#E9DFC8" stroke-width="1.5"/>')+'<circle cx="50" cy="50" r="14" fill="#D3A95A"/>')],
  leaf:   ['葉子', svg('<path d="M18 82C10 38 40 12 86 14c4 46-22 76-60 66" fill="#93A67F"/><path d="M14 90C30 62 48 44 68 32" stroke="#667D55" stroke-width="4" fill="none" stroke-linecap="round"/>')],
  sprout: ['小芽', svg('<path d="M50 90V48" stroke="#71875F" stroke-width="7" stroke-linecap="round"/><path d="M50 52C48 28 30 20 10 24c2 22 18 32 40 28z" fill="#A5B78F"/><path d="M50 46c0-22 16-32 38-30 0 22-16 34-38 30z" fill="#879C72"/>')],
  sun:    ['太陽', svg(Array.from({length:10},(_,i)=>`<path d="M50 6v12" stroke="#D8AE69" stroke-width="8" stroke-linecap="round" transform="rotate(${i*36} 50 50)"/>`).join('')+'<circle cx="50" cy="50" r="25" fill="#DDBC79"/>')],
  cloud:  ['雲朵', svg('<path d="M26 74a18 18 0 010-36 25 25 0 0147-6 21 21 0 013 42z" fill="#fff" stroke="#AFC2D0" stroke-width="4"/>')],
  rainbow:['彩虹', svg('<g fill="none" stroke-width="9"><path d="M12 74a38 38 0 0176 0" stroke="#CF9F98"/><path d="M21 74a29 29 0 0158 0" stroke="#DDC48F"/><path d="M30 74a20 20 0 0140 0" stroke="#9DBAAC"/></g>')],
  pencil: ['鉛筆', svg('<g transform="rotate(45 50 50)"><rect x="40" y="8" width="20" height="13" rx="5" fill="#CF9F98"/><rect x="40" y="19" width="20" height="50" fill="#DDBC79"/><path d="M40 69h20L50 92z" fill="#F7E3C5"/><path d="M46 83h8l-4 9z" fill="#5B4A40"/></g>')],
  berry:  ['草莓', svg('<path d="M50 92C22 78 14 50 26 36c12-10 36-10 48 0 12 14 4 42-24 56z" fill="#BF7A74"/><path d="M50 36L30 24l14 0 6-14 6 14h14z" fill="#879C72" stroke="#879C72" stroke-width="4" stroke-linejoin="round"/><g fill="#FFE7B0"><circle cx="38" cy="50" r="2.5"/><circle cx="60" cy="48" r="2.5"/><circle cx="50" cy="62" r="2.5"/><circle cx="40" cy="70" r="2.5"/><circle cx="62" cy="66" r="2.5"/></g>')],
  bulb:   ['點子', svg('<path d="M50 8a30 30 0 00-17 55c4 4 5 8 5 11h24c0-3 1-7 5-11A30 30 0 0050 8z" fill="#E3CB92"/><path d="M40 82h20M43 91h14" stroke="#A89584" stroke-width="6" stroke-linecap="round"/>')],
  medal:  ['獎章', svg('<path d="M32 52l-10 40 17-9 11 11V60zM68 52l10 40-17-9-11 11V60z" fill="#8FA9BC"/><circle cx="50" cy="38" r="29" fill="#DDBC79"/><circle cx="50" cy="38" r="20" fill="#EEDDB3"/><path d="M41 38l7 7 13-14" stroke="#8D6C38" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')],
  tapeP:  ['粉色紙膠帶', svg('<path d="M4 38l92-6 1 28-92 6z" fill="#D9B5B0" opacity=".88"/><g fill="#fff" opacity=".75"><circle cx="20" cy="51" r="4"/><circle cx="40" cy="49" r="4"/><circle cx="60" cy="48" r="4"/><circle cx="80" cy="47" r="4"/></g>')],
  tapeG:  ['綠色紙膠帶', svg('<path d="M3 32l92 6-1 28-92-6z" fill="#B4C2A0" opacity=".9"/><g stroke="#fff" stroke-width="4" opacity=".7"><path d="M20 33l-8 28M40 34l-8 28M60 36l-8 28M80 37l-8 28"/></g>')],
  spark:  ['亮晶晶', svg('<path d="M42 12q4 30 30 36-26 6-30 36-4-30-30-36 26-6 30-36z" fill="#DDBE7C"/><path d="M78 10q2 13 13 16-11 3-13 16-2-13-13-16 11-3 13-16z" fill="#D9ABA6"/><path d="M78 64q2 10 10 12-8 2-10 12-2-10-10-12 8-2 10-12z" fill="#A3B9C8"/>')],
  under:  ['手繪底線', svg('<path d="M6 48q24-10 46-3t42-3M16 62q30-8 66-3" stroke="#B98A6B" stroke-width="5" fill="none" stroke-linecap="round"/>')],
  ring:   ['圈重點', svg('<path d="M72 18C38 4 6 26 9 54c3 27 40 37 66 24 22-11 24-44 1-58-12-7-28-9-42-4" stroke="#BF7A74" stroke-width="4" fill="none" stroke-linecap="round"/>')],
  arrow:  ['箭頭', svg('<path d="M10 74C22 38 50 26 86 34M68 18l19 16-18 18" stroke="#5F7486" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')],
  corner: ['相角', svg('<path d="M8 8h72L8 80z" fill="#5A4E44"/><path d="M8 8h48L8 56z" fill="#74665A"/>')],
};

/* 示範用插圖（取代真實學生照片） */
const scene = (sky, body) => svg(`<rect width="400" height="280" fill="${sky}"/><rect y="205" width="400" height="75" fill="#CDB595"/><rect y="205" width="400" height="8" fill="#DCC9AE"/>${body}`,400,280);
const pot = '<path d="M150 150h100l-13 78h-74z" fill="#B9836A"/><path d="M200 150h50l-13 78h-37z" fill="#9E6C55" opacity=".55"/><rect x="142" y="138" width="116" height="22" rx="8" fill="#C9967D"/>';
const ART = {
  seed: scene('#EFE6D4','<circle cx="330" cy="58" r="30" fill="#E0C283"/>'+pot+'<path d="M200 140q-2-20 6-30" stroke="#71875F" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M206 112c-2-16-16-20-30-16 2 14 14 22 30 16z" fill="#9DB088"/>'),
  grow: scene('#DCE4E8','<path d="M40 70a16 16 0 010-32 24 24 0 0146-4 18 18 0 010 36z" fill="#fff"/>'+pot+'<path d="M200 140C196 104 206 80 200 46" stroke="#71875F" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M200 116c-10-26-38-30-60-20 8 22 34 32 60 20z" fill="#9DB088"/><path d="M202 92c10-28 38-32 62-22-8 24-36 34-62 22z" fill="#7F956A"/><path d="M200 60c-8-20-30-24-46-14 6 18 26 24 46 14z" fill="#9DB088"/>'),
  volcano: scene('#EADDD9','<path d="M90 214L170 92h60l80 122z" fill="#94796A"/><path d="M200 92h30l80 122H200z" fill="#7B6356" opacity=".6"/><path d="M168 96q16 20 14 52 0 12 12 8 6-14 8-34 6 40 14 50 12 4 10-12-4-40 10-64z" fill="#C9775A"/><g fill="#D9B8A8"><path d="M190 84c-22-6-18-30-2-32-4-20 22-28 32-14 18-6 30 14 16 26 6 14-14 26-26 18z"/></g>'),
  book: scene('#E2DDE6','<path d="M200 90c-30-24-80-26-120-14v120c40-12 90-10 120 12 30-22 80-24 120-12V76c-40-12-90-10-120 14z" fill="#fff"/><path d="M200 90v118" stroke="#C9BFD2" stroke-width="5"/><g stroke="#C9BFD2" stroke-width="6" stroke-linecap="round"><path d="M104 104q38-6 72 8M104 130q38-6 72 8M104 156q38-6 72 8"/></g><path d="M260 158c-34-22-32-52-12-52 7 0 11 5 12 10 1-5 5-10 12-10 20 0 22 30-12 52z" fill="#C98B87"/>'),
};

const ICON = {
  text:'M5 6h14M12 6v13M9 19h6', head:'M6 5v14M18 5v14M6 12h12', image:'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', camera:'M4 8h4l2-3h4l2 3h4v11H4zM12 16.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4',
  up:'M12 19V6M6 11l6-6 6 6', down:'M12 5v13M6 13l6 6 6-6', trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', half:'M4 5h16v14H4zM12 5v14', full:'M4 5h16v14H4z',
  undo:'M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6', out:'M12 4v11M7 11l5 5 5-5M5 20h14', send:'M4 12l16-8-6 16-3-6z',
  back:'M15 5l-7 7 7 7', plus:'M12 5v14M5 12h14', minus:'M5 12h14', copy:'M8 8h12v12H8zM16 8V4H4v12h4', palette:'M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 003-3c0-5-4-9-9-9zM7.5 11h.01M11 7.5h.01M15.5 8.5h.01', sticker:'M12 3l2.6 5.7 6.2.7-4.6 4.2 1.3 6.1L12 16.6l-5.5 3.1 1.3-6.1L3.2 9.4l6.2-.7z',
  rot:'M20 12a8 8 0 11-3-6.2M20 4v5h-5', x:'M6 6l12 12M18 6L6 18', align:'M5 6h14M8 12h8M6 18h12', size:'M4 18l5-12 5 12M6 14h6M16 18l2.5-6 2.5 6', style:'M4 6h16v12H4zM8 10h8M8 14h5', pages:'M7 3h10v14H7zM4 7v14h10',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
