/* دروسي – الطباعة المختارة، ملخّص المراجعة، طباعة الملاحظات، التظليل، والتحكم بالخط */
(function () {
'use strict';

state.hl = state.hl || {};               // lessonKey -> [{id, t, c, o, at}]
const HL_COLORS = { y: 'أصفر', g: 'أخضر', p: 'وردي', b: 'أزرق' };
const norm = t => String(t || '').replace(/\s+/g, ' ').trim();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hlCount = k => (state.hl[k] || []).length;
const touchHl = () => { state.xAt = Date.now(); save(); };

/* ================= 1) التحكم بالخط ================= */
const FK = 'dorosi.font';
const FDEF = { size: 19, lh: 'normal', font: 'auto', width: 'normal' };
let F = FDEF;
try { F = Object.assign({}, FDEF, JSON.parse(localStorage.getItem(FK) || '{}')); } catch (e) {}
function applyFont() {
  const b = document.body;
  b.style.setProperty('--rs', F.size + 'px');
  b.style.setProperty('--rz', (F.size / 19).toFixed(3));
  b.dataset.font = F.font; b.dataset.lh = F.lh; b.dataset.width = F.width;
}
function saveFont() { try { localStorage.setItem(FK, JSON.stringify(F)); } catch (e) {} applyFont(); renderFontPanel(); }
window.fontSet = function (key, val) {
  if (key === 'size') F.size = Math.max(14, Math.min(28, F.size + val));
  else if (key === 'reset') F = Object.assign({}, FDEF);
  else F[key] = val;
  saveFont();
};
function seg(key, opts) {
  return `<div class="fseg">${opts.map(([v, t]) => `<button class="${F[key] === v ? 'on' : ''}" onclick="fontSet('${key}','${v}')">${t}</button>`).join('')}</div>`;
}
function renderFontPanel() {
  const p = document.getElementById('fontPanel'); if (!p) return;
  p.innerHTML = `<div class="fhead"><b>Aa شكل القراءة</b><button class="x" onclick="fontPanel(false)" aria-label="إغلاق">✕</button></div>
    <div class="frow"><span>حجم الخط</span><div class="fsize"><button onclick="fontSet('size',-1)" aria-label="أصغر">−</button><b>${F.size}</b><button onclick="fontSet('size',1)" aria-label="أكبر">+</button></div></div>
    <div class="frow"><span>المسافة بين الأسطر</span>${seg('lh', [['tight', 'ضيّقة'], ['normal', 'عادية'], ['wide', 'واسعة']])}</div>
    <div class="frow"><span>نوع الخط</span>${seg('font', [['auto', 'الأصلي'], ['naskh', 'نسخ'], ['plex', 'عصري'], ['plain', 'بسيط']])}</div>
    <div class="frow"><span>عرض النص</span>${seg('width', [['narrow', 'ضيّق'], ['normal', 'عادي'], ['wide', 'عريض']])}</div>
    <button class="btn" style="width:100%;justify-content:center" onclick="fontSet('reset')">↺ الرجوع للإعدادات الأصلية</button>`;
}
window.fontPanel = function (show) {
  let p = document.getElementById('fontPanel');
  if (!p) { p = document.createElement('div'); p.id = 'fontPanel'; p.className = 'sheet'; document.body.appendChild(p); }
  const open = show === undefined ? !p.classList.contains('open') : show;
  if (open) { hideBar(); renderFontPanel(); }
  p.classList.toggle('open', open);
};

/* ================= 2) التظليل ================= */
function textIndex(root) {
  // index of all non-space characters, so a selection that crosses paragraphs still matches
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentNode && n.parentNode.closest && n.parentNode.closest('style,script,textarea')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  let s = '', map = [], n;
  while ((n = w.nextNode())) {
    const v = n.nodeValue;
    for (let i = 0; i < v.length; i++) if (!/\s/.test(v[i])) { s += v[i]; map.push([n, i]); }
  }
  return { s, map };
}
const key = t => String(t || '').replace(/\s+/g, '');
function occurrences(s, t) { const out = []; let i = -1; while ((i = s.indexOf(t, i + 1)) >= 0) out.push(i); return out; }
function wrap(map, a, b, h) {
  const segs = [];
  for (let i = a; i < b; i++) {
    const [n, o] = map[i], last = segs[segs.length - 1];
    if (last && last.n === n) last.e = o + 1; else segs.push({ n, s: o, e: o + 1 });
  }
  segs.forEach(({ n, s, e }) => {
    if (!n.parentNode || !n.nodeValue.slice(s, e).trim()) return;
    if (/^(TABLE|TBODY|THEAD|TR|UL|OL)$/.test(n.parentNode.tagName)) return;
    const mid = s > 0 ? n.splitText(s) : n;
    if (e - s < mid.nodeValue.length) mid.splitText(e - s);
    const m = document.createElement('mark');
    m.className = 'hl hl-' + h.c; m.dataset.hl = h.id;
    mid.parentNode.insertBefore(m, mid); m.appendChild(mid);
  });
}
function applyHl(root, k) {
  (state.hl[k] || []).forEach(h => {
    const { s, map } = textIndex(root), t = key(h.t);
    if (!t) return;
    const occ = occurrences(s, t);
    if (!occ.length) return;
    const a = occ[Math.min(h.o || 0, occ.length - 1)];
    wrap(map, a, a + t.length, h);
  });
}
window.applyHl = applyHl;

let lastSel = null, curKey = null, curLesson = null;
function bar() {
  let b = document.getElementById('hlBar');
  if (!b) {
    b = document.createElement('div'); b.id = 'hlBar'; b.className = 'hlbar';
    b.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
    b.addEventListener('mousedown', e => e.preventDefault());
    document.body.appendChild(b);
  }
  return b;
}
function hideBar() { const b = document.getElementById('hlBar'); if (b) b.classList.remove('open'); }
function showSelBar() {
  const b = bar();
  b.innerHTML = `<span class="lbl">🖍️ ظلّل:</span>${Object.keys(HL_COLORS).map(c => `<button class="dot hl-${c}" aria-label="${HL_COLORS[c]}" onclick="hlAdd('${c}')"></button>`).join('')}
    <span class="sep"></span><button class="btn" onclick="hlAsk()">💬 اسأل Claude</button>`;
  b.classList.add('open');
}
function showMarkBar(id) {
  const b = bar();
  b.innerHTML = `<span class="lbl">التظليل:</span>${Object.keys(HL_COLORS).map(c => `<button class="dot hl-${c}" aria-label="${HL_COLORS[c]}" onclick="hlRecolor('${id}','${c}')"></button>`).join('')}
    <span class="sep"></span><button class="btn" onclick="hlRemove('${id}')">🗑️ إزالة</button><button class="btn" onclick="hideBarX()">✕</button>`;
  b.classList.add('open');
}
window.hideBarX = hideBar;
document.addEventListener('selectionchange', () => {
  clearTimeout(document._hlT);
  document._hlT = setTimeout(() => {
    const body = document.getElementById('lessonBody'), sel = window.getSelection();
    if (!body || !sel || sel.isCollapsed || !sel.rangeCount) { if (lastSel && (!sel || sel.isCollapsed)) { lastSel = null; const b = document.getElementById('hlBar'); if (b && b.querySelector('[onclick^="hlAdd"]')) hideBar(); } return; }
    const r = sel.getRangeAt(0);
    if (!body.contains(r.commonAncestorContainer)) return;
    const t = norm(sel.toString());
    if (t.length < 2 || t.length > 2000) return;
    lastSel = { t, r: r.cloneRange() };
    showSelBar();
  }, 220);
});
window.hlAdd = function (c) {
  const body = document.getElementById('lessonBody');
  if (!lastSel || !body || !curKey) return;
  const { s, map } = textIndex(body), lk = key(lastSel.t), occ = occurrences(s, lk);
  if (!occ.length) { toast('تعذّر التظليل – جرّب تحديد جزء أصغر'); return; }
  let o = 0;
  for (let i = 0; i < occ.length; i++) { const [n, off] = map[occ[i]]; try { if (lastSel.r.isPointInRange(n, off)) { o = i; break; } } catch (e) {} }
  const h = { id: uid(), t: lastSel.t, c, o, at: Date.now() };
  (state.hl[curKey] = state.hl[curKey] || []).push(h);
  touchHl();
  window.getSelection().removeAllRanges(); lastSel = null;
  wrap(map, occ[o], occ[o] + lk.length, h);
  hideBar(); updateHlBtn(); toast('🖍️ تم التظليل');
};
window.hlRemove = function (id) {
  Object.keys(state.hl).forEach(k => { state.hl[k] = state.hl[k].filter(h => h.id !== id); if (!state.hl[k].length) delete state.hl[k]; });
  touchHl();
  document.querySelectorAll(`mark[data-hl="${id}"]`).forEach(m => { const p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); });
  hideBar(); updateHlBtn(); toast('أُزيل التظليل');
};
window.hlRecolor = function (id, c) {
  Object.values(state.hl).forEach(a => a.forEach(h => { if (h.id === id) h.c = c; }));
  touchHl();
  document.querySelectorAll(`mark[data-hl="${id}"]`).forEach(m => { m.className = 'hl hl-' + c; });
  hideBar();
};
window.hlAsk = function () {
  if (!lastSel || !curLesson) return;
  const { s, l } = curLesson;
  const p = `أدرس الآن «${s.title}» – الدرس ${l.n}: ${l.title}.\n\nلم أفهم هذه الفقرة جيدًا:\n«${lastSel.t.slice(0, 1500)}»\n\nاشرحها لي بشكل أبسط مع مثال، ثم اسألني سؤالًا واحدًا لتتأكد أنني فهمت.`;
  try { navigator.clipboard.writeText(p); } catch (e) {}
  window.open('https://claude.ai/new?q=' + encodeURIComponent(p), '_blank');
  hideBar();
};
document.addEventListener('click', e => {
  if (!e.target.isConnected) return;   // the panel re-rendered under the tap
  const m = e.target.closest && e.target.closest('#lessonBody mark.hl');
  if (m) { const s = window.getSelection(); if (s && !s.isCollapsed) return; showMarkBar(m.dataset.hl); return; }
  if (!e.target.closest('#hlBar') && !e.target.closest('#fontPanel') && !e.target.closest('[onclick*="fontPanel"]')) {
    const b = document.getElementById('hlBar'); if (b && b.querySelector('[onclick^="hlRemove"]')) hideBar();
    if (!e.target.closest('#lessonBody')) fontPanel(false);
  }
});
function updateHlBtn() { const b = document.getElementById('hlBtn'); if (b && curKey) b.textContent = '🖍️ ' + hlCount(curKey); }

/* hook into lesson page */
const _extras = window.lessonExtras;
window.lessonExtras = function (s, l, k) {
  return (_extras ? _extras(s, l, k) : '') +
    `<button class="btn" onclick="fontPanel()" aria-label="شكل القراءة">Aa</button>
     <button class="btn" id="hlBtn" title="ما ظلّلته في هذا الدرس" onclick="go('#/hl')">🖍️ ${hlCount(k)}</button>`;
};
const _viewLesson = viewLesson;
window.viewLesson = viewLesson = async function (sid, n) {
  hideBar(); fontPanel(false);
  await _viewLesson(sid, n);
  const s = subjById(sid); if (!s) return;
  const l = s.lessons.find(x => String(x.n) === String(n)); if (!l) return;
  curKey = lid(sid, l.n); curLesson = { s, l };
  const body = document.getElementById('lessonBody');
  if (body) applyHl(body, curKey);
  if (!localStorage.getItem('dorosi.hlTip')) { toast('💡 حدّد أي جملة في الدرس لتظليلها'); try { localStorage.setItem('dorosi.hlTip', '1'); } catch (e) {} }
};
window.addEventListener('hashchange', () => { if (!/^#\/l\//.test(location.hash)) { curKey = null; hideBar(); fontPanel(false); } });

/* page: all highlights */
function viewHl() {
  setColor(null);
  const groups = allL().filter(x => hlCount(x.k));
  const total = groups.reduce((a, x) => a + hlCount(x.k), 0);
  $app.innerHTML = `<div class="crumbs"><a onclick="go('#/')">المكتبة</a> ‹ ما ظلّلته</div>
    <div class="subjhead"><h2 style="margin:0">🖍️ ما ظلّلته (${total})</h2>
    ${total ? `<button class="btn" onclick="go('#/print/notes')">🖨️ اطبعه PDF</button>` : ''}</div>
    ${groups.length ? groups.map(x => `<section class="hlgroup" style="--c:${x.s.color}">
      <div class="hlhead" onclick="go('#/l/${x.s.id}/${x.l.n}')"><span class="tag">${x.s.icon} ${esc(x.s.title)}</span> <b dir="auto">الدرس ${x.l.n}: ${esc(x.l.title)}</b> ←</div>
      ${state.hl[x.k].map(h => `<blockquote class="hlq"><mark class="hl hl-${h.c}" dir="auto">${esc(h.t)}</mark></blockquote>`).join('')}
    </section>`).join('') : '<div class="empty">حدّد أي جملة داخل درس واختر لونًا لتظليلها، وستجدها هنا.</div>'}`;
}
const allL = () => { const a = []; SUBJECTS.forEach(s => s.lessons.forEach(l => a.push({ s, l, k: lid(s.id, l.n) }))); return a; };

/* ================= 3) استوديو الطباعة ================= */
const PK = 'dorosi.print';
let P = { mode: 'full', cover: true, notes: true, hl: true, newPage: true, title: '' };
try { P = Object.assign(P, JSON.parse(localStorage.getItem(PK) || '{}')); } catch (e) {}
let pick = new Set();
const saveP = () => { try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) {} };
const MODES = {
  full: ['📄', 'الدرس كاملًا', 'كل محتوى الدرس كما هو، مع تظليلاتك وملاحظاتك'],
  summary: ['📌', 'ملخّص للمراجعة', 'المصطلحات والخلاصة والأسئلة وما ظلّلته فقط – للمراجعة قبل الامتحان'],
  notes: ['📝', 'ملاحظاتي وتظليلاتي', 'ما كتبته وما ظلّلته في كل درس، بدون نص الدرس']
};

function viewPrint(arg, arg2) {
  setColor(null);
  if (arg === 'notes') { P.mode = 'notes'; pick = new Set(allL().filter(x => (state.notes[x.k] || '').trim() || hlCount(x.k)).map(x => x.k)); }
  else if (arg === 's' && arg2) { pick = new Set((subjById(arg2) || { lessons: [] }).lessons.map(l => lid(arg2, l.n))); }
  else if (arg === 'l' && arg2) { pick = new Set([arg2]); }
  saveP();
  renderPrint();
  if (arg) history.replaceState(null, '', '#/print');
}
function renderPrint() {
  const openSubs = new Set([...document.querySelectorAll('.psubj[open]')].map(d => d.dataset.s));
  $app.innerHTML = `<div class="crumbs"><a onclick="go('#/')">المكتبة</a> ‹ طباعة دروس مختارة</div>
  <h2 style="margin:4px 0 12px">🖨️ طباعة دروس مختارة</h2>
  <section class="pbox">
    <h3>ماذا أطبع؟</h3>
    <div class="pmodes">${Object.entries(MODES).map(([m, [ic, t, d]]) => `
      <label class="pmode ${P.mode === m ? 'on' : ''}"><input type="radio" name="pm" ${P.mode === m ? 'checked' : ''} onchange="pSet('mode','${m}')">
      <span class="pic">${ic}</span><b>${t}</b><small>${d}</small></label>`).join('')}</div>
    <div class="popts">
      <label><input type="checkbox" ${P.cover ? 'checked' : ''} onchange="pSet('cover',this.checked)"> غلاف وفهرس</label>
      ${P.mode !== 'notes' ? `<label><input type="checkbox" ${P.notes ? 'checked' : ''} onchange="pSet('notes',this.checked)"> ملاحظاتي</label>
      <label><input type="checkbox" ${P.hl ? 'checked' : ''} onchange="pSet('hl',this.checked)"> التظليل</label>` : ''}
      <label><input type="checkbox" ${P.newPage ? 'checked' : ''} onchange="pSet('newPage',this.checked)"> كل درس في صفحة جديدة</label>
    </div>
    <label class="ptitle">عنوان الملف <input id="pTitle" value="${esc(P.title || '')}" placeholder="مثلًا: مراجعة الأدوية النفسية" oninput="P_title(this.value)"></label>
  </section>
  <section class="pbox">
    <div class="phead"><h3>اختر الدروس</h3><span id="pCount" class="pcount"></span></div>
    <div class="filters" style="margin-bottom:10px">
      <button class="chip" onclick="pQuick('all')">الكل</button>
      <button class="chip" onclick="pQuick('none')">إلغاء الكل</button>
      <button class="chip" onclick="pQuick('done')">المدروسة</button>
      <button class="chip" onclick="pQuick('todo')">غير المدروسة</button>
      <button class="chip" onclick="pQuick('fav')">⭐ المفضّلة</button>
      <button class="chip" onclick="pQuick('notes')">📝 فيها ملاحظات أو تظليل</button>
    </div>
    ${SUBJECTS.map(s => {
      const keys = s.lessons.map(l => lid(s.id, l.n)), n = keys.filter(k => pick.has(k)).length;
      return `<details class="psubj" data-s="${s.id}" style="--c:${s.color}" ${openSubs.has(s.id) || (n && n < keys.length) ? 'open' : ''}>
        <summary><input type="checkbox" class="sall" data-s="${s.id}" ${n === keys.length && n ? 'checked' : ''} onclick="event.stopPropagation()" onchange="pSubj('${s.id}',this.checked)">
          <span class="sic">${s.icon}</span><b>${esc(s.title)}</b><span class="pn">${n ? n + ' / ' : ''}${keys.length}</span></summary>
        <div class="plessons">${s.lessons.map(l => { const k = lid(s.id, l.n); return `
          <label class="pl ${state.done[k] ? 'done' : ''}"><input type="checkbox" ${pick.has(k) ? 'checked' : ''} onchange="pOne('${k}',this.checked)">
          <span class="ln">${l.n}</span><span dir="auto">${esc(l.title)}</span>${(state.notes[k] || '').trim() ? '<i>📝</i>' : ''}${hlCount(k) ? '<i>🖍️</i>' : ''}</label>`; }).join('')}</div>
      </details>`; }).join('')}
  </section>
  <div class="pgo"><button class="btn primary" id="pGo" onclick="pBuild()">🖨️ جهّز ملف PDF</button></div>`;
  document.querySelectorAll('.sall').forEach(cb => { const s = subjById(cb.dataset.s), n = s.lessons.filter(l => pick.has(lid(s.id, l.n))).length; cb.indeterminate = n > 0 && n < s.lessons.length; });
  pCount();
}
function pCount() {
  const n = pick.size, e = document.getElementById('pCount'), g = document.getElementById('pGo');
  if (e) e.textContent = n ? `اخترت ${n} ${n === 1 ? 'درسًا' : n <= 10 ? 'دروس' : 'درسًا'}` : 'لم تختر شيئًا بعد';
  if (g) { g.disabled = !n; g.textContent = n ? `🖨️ جهّز ملف PDF (${n})` : '🖨️ اختر دروسًا أولًا'; }
}
window.P_title = v => { P.title = v; saveP(); };
window.pSet = function (k, v) { P[k] = v; saveP(); renderPrint(); };
window.pOne = function (k, on) { on ? pick.add(k) : pick.delete(k); refreshSubj(k.split('/')[0]); pCount(); };
function refreshSubj(sid) {
  const s = subjById(sid); if (!s) return;
  const n = s.lessons.filter(l => pick.has(lid(s.id, l.n))).length, d = document.querySelector(`.psubj[data-s="${sid}"]`); if (!d) return;
  const cb = d.querySelector('.sall'); cb.checked = n === s.lessons.length && n > 0; cb.indeterminate = n > 0 && n < s.lessons.length;
  d.querySelector('.pn').textContent = (n ? n + ' / ' : '') + s.lessons.length;
}
window.pSubj = function (sid, on) {
  const s = subjById(sid); s.lessons.forEach(l => { const k = lid(s.id, l.n); on ? pick.add(k) : pick.delete(k); });
  document.querySelectorAll(`.psubj[data-s="${sid}"] .pl input`).forEach(cb => cb.checked = on);
  refreshSubj(sid); pCount();
};
window.pQuick = function (q) {
  const f = { all: () => true, none: () => false, done: x => !!state.done[x.k], todo: x => !state.done[x.k], fav: x => !!(state.fav || {})[x.k], notes: x => !!((state.notes[x.k] || '').trim() || hlCount(x.k)) }[q];
  pick = new Set(allL().filter(f).map(x => x.k));
  renderPrint();
  if (q !== 'none') document.querySelectorAll('.psubj').forEach(d => { if (d.querySelector('.pl input:checked')) d.open = true; });
};

/* ---- content extraction for summary mode ---- */
const RE_TERMS = /(مصطلح|قاموس|مفردات|الكلمات الجديدة|بطاقة الموضوع|מילון|מושגים|glossary|terms|vocabulary|key words)/i;
const RE_SUM = /(خلاص|ملخّص|ملخص|تلخيص|סיכום|תקציר|summary|key points|takeaway|لآلئ|أهم النقاط|أهم ما|ماذا تعلّمنا|ماذا تعلمنا|מה למדנו|في جملة|يجب أن تحفظ|يجب حفظ|احفظ|تذكّر|نقاط للتذكر|الفكرة الأساسية|bottom line)/i;
const RE_Q = /(اختبار|أسئلة|اسئلة|سؤال|שאלות|שאלה|מבחן|quiz|questions|practice question)/i;
function sections(root, re) {
  const taken = new Set(), out = [];
  root.querySelectorAll('h2,h3,h4').forEach(h => {
    if (!re.test(h.textContent)) return;
    for (let a = h; a && a !== root; a = a.parentNode) if (taken.has(a)) return;
    const lvl = +h.tagName[1], box = document.createElement('div'); box.className = 'psec';
    box.appendChild(h.cloneNode(true)); taken.add(h);
    let n = h.nextSibling;
    while (n) {
      if (n.nodeType === 1 && (/^H[1-4]$/.test(n.tagName) && +n.tagName[1] <= lvl)) break;
      if (n.nodeType === 1 && n.querySelector && n.querySelector('h1,h2' + (lvl >= 3 ? ',h3' : ''))) break;
      box.appendChild(n.cloneNode(true)); taken.add(n); n = n.nextSibling;
    }
    if (box.textContent.trim().length > h.textContent.trim().length + 3) out.push(box);
  });
  return out;
}
function boldTerms(root) {
  const seen = new Set(), out = [];
  root.querySelectorAll('strong,b').forEach(el => {
    const t = norm(el.textContent).replace(/[:：،,.]+$/, '');
    if (t.length < 2 || t.length > 32 || /^\d+$/.test(t) || /[?؟:：]/.test(t) || /^[^\p{L}]/u.test(t) || seen.has(t)) return;
    if (/(correct|answer|why |rationale|key point|strategy|option|الإجابة|الجواب|الصحيح)/i.test(t)) return;
    if (/^(مثال|ملاحظة|سؤال|الجواب|الإجابة|لماذا|الخلاصة|خلاصة|مهم|انتبه|الواجب|Answer|Rationale|Question|Note|Tip|שאלה|תשובה|דוגמה|הערה|عربي|عبري|English)$/i.test(t)) return;
    seen.add(t); out.push(t);
  });
  return out.slice(0, 24);
}
function renderTo(md) {
  const d = document.createElement('div');
  d.innerHTML = renderMd(md);
  d.querySelectorAll('script').forEach(e => e.remove());
  return d;
}
function notesBlock(k) {
  const n = (state.notes[k] || '').trim();
  return n ? `<div class="pnotes"><h4>📝 ملاحظاتي</h4><div dir="auto">${esc(n)}</div></div>` : '';
}
function hlBlock(k, title) {
  const a = state.hl[k] || [];
  return a.length ? `<div class="phl"><h4>${title || '🖍️ ما ظلّلته'}</h4>${a.map(h => `<p dir="auto"><mark class="hl hl-${h.c}">${esc(h.t)}</mark></p>`).join('')}</div>` : '';
}
async function lessonHtml(x) {
  const { s, l, k } = x;
  const md = await loadMd(s, l);
  const head = `<div class="pmeta" style="--c:${s.color}">${s.icon} ${esc(s.title)} · الدرس ${l.n}${l.date ? ' · ' + esc(l.date) : ''}</div>`;
  const cls = `plesson ${P.newPage ? 'newpage' : ''}`;
  if (P.mode === 'notes') {
    return `<article class="${cls} lesson md" id="p-${k.replace('/', '-')}">${head}<h2 class="ptl" dir="auto">${esc(l.title)}</h2>${hlBlock(k)}${notesBlock(k)}</article>`;
  }
  const root = renderTo(md);
  if (P.mode === 'full') {
    if (P.hl) applyHl(root, k);
    return `<article class="${cls} lesson ${isHtml(md) ? 'raw' : 'md'}" id="p-${k.replace('/', '-')}">${head}${root.innerHTML}${P.notes ? notesBlock(k) : ''}</article>`;
  }
  // summary
  const terms = sections(root, RE_TERMS), sums = sections(root, RE_SUM), qs = sections(root, RE_Q), bt = boldTerms(root);
  let body = '';
  if (terms.length) body += `<div class="pgrp"><h3 class="pg">📘 المصطلحات</h3>${terms.map(e => e.outerHTML).join('')}</div>`;
  if (sums.length) body += `<div class="pgrp"><h3 class="pg">✨ الخلاصة وأهم النقاط</h3>${sums.map(e => e.outerHTML).join('')}</div>`;
  if (!terms.length && !sums.length) {
    const ps = [...root.querySelectorAll('p,li')].map(p => norm(p.textContent)).filter(t => t.length > 60).slice(0, 4);
    if (ps.length) body += `<div class="pgrp"><h3 class="pg">✨ الفكرة الأساسية</h3>${ps.map(t => `<p dir="auto">${esc(t)}</p>`).join('')}</div>`;
  }
  if (bt.length) body += `<div class="pgrp"><h3 class="pg">🔑 كلمات مفتاحية من الدرس</h3><div class="pterms">${bt.map(t => `<span dir="auto">${esc(t)}</span>`).join('')}</div></div>`;
  if (qs.length) body += `<div class="pgrp"><h3 class="pg">❓ أسئلة للمراجعة</h3>${qs.map(e => e.outerHTML).join('')}</div>`;
  if (P.hl) body += hlBlock(k);
  if (P.notes) body += notesBlock(k);
  return `<article class="${cls} lesson md psum" id="p-${k.replace('/', '-')}">${head}<h2 class="ptl" dir="auto">${esc(l.title)}</h2>${body || '<p>لا يوجد ملخّص واضح في هذا الدرس.</p>'}</article>`;
}
function coverHtml(items) {
  const subs = SUBJECTS.filter(s => items.some(x => x.s === s));
  const title = (P.title || '').trim() || (subs.length === 1 ? subs[0].title : 'مختارات دروسي');
  const today = new Date().toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
  const cover = `<section class="pcover">
    <div class="pc-top">📚 دروسي</div>
    <h1 dir="auto">${esc(title)}</h1>
    <p class="pc-mode">${MODES[P.mode][0]} ${MODES[P.mode][1]} · ${items.length} ${items.length === 1 ? 'درس' : items.length <= 10 ? 'دروس' : 'درسًا'}</p>
    <div class="pc-books">${subs.map(s => `<div class="pc-book" style="--c:${s.color}"><span>${s.icon}</span><b>${esc(s.title)}</b></div>`).join('')}</div>
    <p class="pc-date">${today}</p></section>`;
  const toc = `<section class="ptoc"><h2>الفهرس</h2>${subs.map(s => `
    <div class="ptoc-s" style="--c:${s.color}"><h3>${s.icon} ${esc(s.title)}</h3><ol>${items.filter(x => x.s === s).map(x => `
      <li><a href="#p-${x.k.replace('/', '-')}"><span class="tn">${x.l.n}</span><span dir="auto">${esc(x.l.title)}</span></a></li>`).join('')}</ol></div>`).join('')}</section>`;
  return { cover: cover + toc, title };
}
async function buildPrint(items, opts) {
  const keep = Object.assign({}, P);
  if (opts) Object.assign(P, opts);
  try {
    if (!items.length) { toast('اختر درسًا واحدًا على الأقل'); return; }
    if (P.mode === 'notes') items = items.filter(x => (state.notes[x.k] || '').trim() || hlCount(x.k));
    if (!items.length) { toast('لا توجد ملاحظات أو تظليل في الدروس التي اخترتها'); return; }
    toast(`جاري تجهيز ${items.length} ${items.length === 1 ? 'درس' : 'دروس'}…`);
    const parts = [];
    for (const x of items) parts.push(await lessonHtml(x));
    const c = coverHtml(items);
    const pa = document.getElementById('printArea');
    pa.className = 'pmode-' + P.mode;
    pa.innerHTML = (P.cover ? c.cover : '') + parts.join('');
    await Promise.all([...pa.querySelectorAll('img')].map(img => img.complete ? 0 : new Promise(r => { img.onload = img.onerror = r; setTimeout(r, 4000); })));
    try { await document.fonts.ready; } catch (e) {}
    const old = document.title;
    document.title = (opts && opts.fileTitle) || c.title;
    setTimeout(() => { window.print(); setTimeout(() => { document.title = old; }, 500); }, 200);
  } finally { if (opts) P = keep; }
}
window.pBuild = function () {
  P.title = (document.getElementById('pTitle') || {}).value || P.title; saveP();
  buildPrint(allL().filter(x => pick.has(x.k)));
};

/* replace the old single-lesson / whole-subject printing so it gets the same look */
window.printLessons = printLessons = function (arr) {
  const items = arr.map(({ s, l }) => ({ s, l, k: lid(s.id, l.n) }));
  const one = items.length === 1;
  buildPrint(items, { mode: 'full', cover: !one, notes: true, hl: true, newPage: true, title: one ? '' : items[0].s.title, fileTitle: one ? items[0].s.title + ' - ' + items[0].l.n : items[0].s.title });
};
window.printSubject = printSubject = function (id) {
  const s = subjById(id); if (!s) return;
  printLessons(s.lessons.map(l => ({ s, l })));
};

/* ================= routes ================= */
const _route = window.extraRoute;
window.extraRoute = function (h) {
  if (h[0] === 'print') { viewPrint(h[1], h[2] && h[3] ? h[2] + '/' + h[3] : h[2]); return true; }
  if (h[0] === 'hl') { viewHl(); return true; }
  return _route ? _route(h) : false;
};

applyFont();
})();
