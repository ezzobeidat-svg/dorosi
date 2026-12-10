/* دروسي – ميزات إضافية: اليوم، اختبار، بطاقات مراجعة، استماع، إحصائيات، مفضّلة، وضع ليلي */
(function(){
'use strict';

/* ---------- state extras ---------- */
state.fav = state.fav || {};
state.srs = state.srs || {};      // cardId -> {b: box 1..5, due: ms}
state.quiz = state.quiz || {};    // lessonKey -> {best, last, at}
state.log = state.log || {};      // 'YYYY-MM-DD' -> count of study actions
state.xAt = state.xAt || 0;
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function touchX() { state.xAt = Date.now(); }
function logStudy() { const k = dayKey(); state.log[k] = (state.log[k] || 0) + 1; touchX(); save(); }
window.logStudy = logStudy;

const _toggleDone = toggleDone;
window.toggleDone = toggleDone = function (sid, n) { _toggleDone(sid, n); if (state.done[lid(sid, n)]) logStudy(); };

function streak() {
  let s = 0; const d = new Date();
  if (!state.log[dayKey(d)]) d.setDate(d.getDate() - 1);   // today not yet counted is ok
  while (state.log[dayKey(d)]) { s++; d.setDate(d.getDate() - 1); }
  return s;
}
const allLessons = () => { const a = []; SUBJECTS.forEach(s => s.lessons.forEach(l => a.push({ s, l, k: lid(s.id, l.n) }))); return a; };

/* ---------- dark mode ---------- */
const DK = 'dorosi.dark';
function applyDark() { document.body.classList.toggle('dark', localStorage.getItem(DK) === '1'); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = localStorage.getItem(DK) === '1' ? '#111417' : '#0f5f5a'; }
window.toggleDark = function () { closeMenu(); localStorage.setItem(DK, localStorage.getItem(DK) === '1' ? '0' : '1'); applyDark(); };
applyDark();

/* ---------- cards: extracted automatically from bold terms ---------- */
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
const cardCache = {};
const LABELS = /^(مثال|مثل|ملاحظة|سؤال|السؤال|الجواب|الإجابة|الجواب الصحيح|لماذا|قصة|القصة|تمرين|المصدر|مصدر|عربي|عبري|بالعربية|بالعبرية|בעברית|الترجمة|ترجمة|English|Arabic|Hebrew|الخلاصة|خلاصة|الهدف|نصيحة|تحذير|مهم|انتبه|الدرس|الواجب|واجب|السياق|التاريخ|التحليل|الفكرة|النتيجة|مثلًا|مثلا|Answer|Rationale|Question|Note|Key|Tip|Why|שאלה|תשובה|דוגמה|הערה)\s*[:：]?$/i;
const scriptOf = t => /[\u0590-\u05FF]/.test(t) ? 'he' : /[\u0600-\u06FF]/.test(t) ? 'ar' : 'la';
async function cardsFor(s, l) {
  const k = lid(s.id, l.n); if (cardCache[k]) return cardCache[k];
  const md = await loadMd(s, l);
  const div = document.createElement('div'); div.innerHTML = renderMd(md);
  div.querySelectorAll('style,script').forEach(e => e.remove());
  const out = [], seen = new Set();
  div.querySelectorAll('strong,b').forEach(el => {
    const term = el.textContent.replace(/\s+/g, ' ').trim().replace(/[:：،,.]+$/, '');
    if (term.length < 2 || term.length > 45 || /^\d+$/.test(term)) return;
    if (/[?؟]$/.test(term) || LABELS.test(term)) return;
    const par = el.closest('p,li,td,blockquote'); if (!par) return;
    const sent = par.textContent.replace(/\s+/g, ' ').trim();
    if (sent.length < term.length + 15 || sent.length > 260) return;
    const front = sent.replace(term, ' ＿＿＿ ');
    if (front === sent) return;
    const id = k + '#' + hash(term + front);
    if (seen.has(term)) return; seen.add(term);
    out.push({ id, k, s, l, term, front, full: sent });
  });
  cardCache[k] = out; return out;
}
const BOX_DAYS = [0, 0, 1, 3, 7, 16, 35];
function due(c) { const r = state.srs[c.id]; return !r || r.due <= Date.now(); }
function grade(c, ok) {
  const r = state.srs[c.id] || { b: 1 };
  r.b = ok ? Math.min(6, r.b + 1) : 1;
  r.due = Date.now() + BOX_DAYS[r.b] * 864e5 - 36e5;
  state.srs[c.id] = r; touchX(); save();
}
async function studiedCards(sid) {
  const ls = allLessons().filter(x => state.done[x.k] && (!sid || x.s.id === sid));
  const arr = await Promise.all(ls.map(x => cardsFor(x.s, x.l)));
  return arr.flat();
}

async function viewCards(sid) {
  setColor(sid ? subjById(sid)?.color : null);
  $app.innerHTML = '<div class="empty">جاري تجهيز البطاقات…</div>';
  const all = await studiedCards(sid);
  const queue = all.filter(due).sort(() => Math.random() - .5).slice(0, 20);
  const subjChips = SUBJECTS.filter(s => s.lessons.some(l => state.done[lid(s.id, l.n)]))
    .map(s => `<button class="chip ${sid === s.id ? 'on' : ''}" onclick="go('#/cards/${s.id}')">${s.icon} ${esc(s.title)}</button>`).join('');
  const head = `<div class="crumbs"><a onclick="go('#/')">الرئيسية</a> ‹ بطاقات المراجعة</div>
    <h2>🃏 بطاقات المراجعة</h2>
    <div class="filters" style="margin-bottom:12px"><button class="chip ${!sid ? 'on' : ''}" onclick="go('#/cards')">كل المواد</button>${subjChips}</div>`;
  if (!all.length) { $app.innerHTML = head + '<div class="empty">البطاقات تُصنع تلقائيًا من الدروس التي علّمتها «تمت دراسته». ادرس درسًا وعلّمه ثم ارجع هنا.</div>'; return; }
  if (!queue.length) { $app.innerHTML = head + `<div class="empty">🎉 لا توجد بطاقات مستحقة الآن.<br>عندك ${all.length} بطاقة؛ ستعود للمراجعة في موعدها.</div>`; return; }
  let i = 0, right = 0;
  const show = (flip) => {
    if (i >= queue.length) { logStudy(); $app.innerHTML = head + `<div class="panel" style="text-align:center"><h3>انتهت الجولة ✅</h3><p>عرفتَ ${right} من ${queue.length}</p><button class="btn primary" onclick="go('#/cards${sid ? '/' + sid : ''}')">جولة أخرى</button> <button class="btn" onclick="go('#/')">الرئيسية</button></div>`; return; }
    const c = queue[i]; setColor(c.s.color);
    $app.innerHTML = head + `<div class="card3d" style="--c:${c.s.color}">
      <div class="cmeta">${c.s.icon} ${esc(c.s.title)} · درس ${c.l.n} · ${i + 1}/${queue.length}</div>
      <div class="cfront" dir="auto">${esc(flip ? c.full : c.front).replace(esc(c.term), '<mark>' + esc(c.term) + '</mark>')}</div>
      ${flip ? `<div class="cans" dir="auto">${esc(c.term)}</div>
        <div class="cbtns"><button class="btn" id="bNo">✗ لم أعرفها</button><button class="btn primary" id="bYes">✓ عرفتها</button></div>`
             : `<button class="btn primary" id="bFlip" style="width:100%">اكشف الإجابة</button>`}
      <a class="clink" onclick="go('#/l/${c.s.id}/${c.l.n}')">فتح الدرس ↗</a></div>`;
    if (flip) { document.getElementById('bYes').onclick = () => { grade(c, true); right++; i++; show(false); }; document.getElementById('bNo').onclick = () => { grade(c, false); i++; show(false); }; }
    else document.getElementById('bFlip').onclick = () => show(true);
  };
  show(false);
}

/* ---------- quiz per lesson ---------- */
async function startQuiz(sid, n) {
  const s = subjById(sid), l = s.lessons.find(x => String(x.n) === String(n)), k = lid(sid, l.n);
  const box = document.getElementById('quizBox'); if (!box) return;
  let cards = await cardsFor(s, l);
  if (cards.length < 4) { // borrow distractor terms from neighbour lessons
    for (const o of s.lessons) { if (o === l) continue; cards = cards.concat((await cardsFor(s, o)).map(c => Object.assign({}, c, { borrowed: true }))); if (cards.length > 12) break; }
  }
  const own = cards.filter(c => !c.borrowed);
  if (own.length < 1 || cards.length < 4) { box.innerHTML = '<div class="panel">لا يوجد في هذا الدرس ما يكفي لاختبار تلقائي. جرّب «💬 ناقش مع Claude» واطلب أن يختبرك.</div>'; box.scrollIntoView({ behavior: 'smooth' }); return; }
  const qs = own.sort(() => Math.random() - .5).slice(0, 5).map(c => {
    const sc = scriptOf(c.term), L = c.term.length;
    const opts = [c.term]; const pool = cards.map(x => x.term).filter(t => t !== c.term)
      .sort((x, y) => ((scriptOf(x) !== sc) - (scriptOf(y) !== sc)) || (Math.abs(x.length - L) - Math.abs(y.length - L)) + (Math.random() - .5) * 8);
    for (const t of pool) { if (opts.length >= 4) break; if (!opts.includes(t)) opts.push(t); }
    return { c, opts: opts.sort(() => Math.random() - .5) };
  });
  let i = 0, score = 0;
  const render = (picked) => {
    if (i >= qs.length) {
      const pct = Math.round(score * 100 / qs.length), prev = state.quiz[k] || {};
      state.quiz[k] = { best: Math.max(prev.best || 0, pct), last: pct, at: Date.now() }; touchX(); logStudy();
      box.innerHTML = `<div class="panel quiz"><h3>🧠 النتيجة: ${score} / ${qs.length} (${pct}%)</h3>
        <p>${pct >= 80 ? 'ممتاز! 🎉' : pct >= 60 ? 'جيد، راجع النقاط التي أخطأت فيها.' : 'يستحق قراءة ثانية للدرس.'}</p>
        <button class="btn primary" onclick="startQuiz('${sid}','${l.n}')">اختبار جديد</button>
        ${pct >= 80 && !state.done[k] ? `<button class="btn" onclick="toggleDone('${sid}',${l.n});route()">✓ علّم كمدروس</button>` : ''}</div>`;
      return;
    }
    const q = qs[i];
    box.innerHTML = `<div class="panel quiz"><h3>🧠 اختبار الدرس · سؤال ${i + 1} من ${qs.length}</h3>
      <p class="qtext" dir="auto">${esc(q.c.front)}</p>
      <div class="opts">${q.opts.map((o, j) => {
        let cls = ''; if (picked != null) { if (o === q.c.term) cls = 'ok'; else if (j === picked) cls = 'bad'; }
        return `<button class="opt ${cls}" data-j="${j}" dir="auto" ${picked != null ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}</div>
      ${picked != null ? `<button class="btn primary" id="qNext" style="margin-top:10px">التالي ←</button>` : ''}</div>`;
    box.querySelectorAll('.opt').forEach(b => b.onclick = () => { const j = +b.dataset.j; if (q.opts[j] === q.c.term) score++; render(j); });
    const nx = document.getElementById('qNext'); if (nx) nx.onclick = () => { i++; render(null); };
  };
  render(null); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
window.startQuiz = startQuiz;

/* ---------- listen (text to speech) ---------- */
let speaking = false;
function langOf(t) { if (/[֐-׿]/.test(t) && !/[؀-ۿ]/.test(t)) return 'he-IL'; if (/[؀-ۿ]/.test(t)) return 'ar-SA'; return 'en-US'; }
function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) {} speaking = false; const b = document.getElementById('ttsBtn'); if (b) b.textContent = '🔊 استمع'; }
window.addEventListener('hashchange', stopSpeak);
window.toggleSpeak = function () {
  if (!('speechSynthesis' in window)) { toast('المتصفح لا يدعم القراءة الصوتية'); return; }
  if (speaking) { stopSpeak(); return; }
  const art = document.getElementById('lessonBody'); if (!art) return;
  const blocks = [...art.querySelectorAll('h1,h2,h3,p,li,td,blockquote')].filter(e => !e.querySelector('p,li,h1,h2,h3'))
    .map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(t => t.length > 1);
  if (!blocks.length) return;
  speechSynthesis.cancel(); speaking = true; document.getElementById('ttsBtn').textContent = '⏹ إيقاف';
  const voices = speechSynthesis.getVoices();
  blocks.forEach((t, idx) => {
    const u = new SpeechSynthesisUtterance(t); u.lang = langOf(t); u.rate = 1;
    const v = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(u.lang.slice(0, 2))); if (v) u.voice = v;
    if (idx === blocks.length - 1) u.onend = stopSpeak;
    speechSynthesis.speak(u);
  });
};

/* ---------- favorites ---------- */
window.toggleFav = function (k) {
  if (state.fav[k]) delete state.fav[k]; else state.fav[k] = Date.now(); touchX(); save();
  const b = document.getElementById('favBtn'); if (b) { b.textContent = state.fav[k] ? '⭐ مفضّل' : '☆ مفضّلة'; b.classList.toggle('star', !!state.fav[k]); }
  toast(state.fav[k] ? 'أُضيف إلى المفضّلة ⭐' : 'أُزيل من المفضّلة');
};
function rowHtml(x, extra) {
  return `<div class="row ${state.done[x.k] ? 'done' : ''}" style="--c:${x.s.color}" onclick="go('#/l/${x.s.id}/${x.l.n}')"><div class="num">${x.s.icon}</div>
    <div class="t"><b dir="auto">${esc(x.l.title)}</b><span><span class="tag">${esc(x.s.title)}</span>درس ${x.l.n}${extra ? ' · ' + extra : ''}</span></div></div>`;
}
function viewFav() {
  setColor(null);
  const items = allLessons().filter(x => state.fav[x.k]).sort((a, b) => state.fav[b.k] - state.fav[a.k]);
  $app.innerHTML = `<div class="crumbs"><a onclick="go('#/')">الرئيسية</a> ‹ المفضّلة</div><h2>⭐ المفضّلة (${items.length})</h2>
    <div class="list">${items.map(x => rowHtml(x)).join('') || '<div class="empty">اضغط ☆ في أي درس لإضافته هنا</div>'}</div>`;
}

/* ---------- today ---------- */
async function dueCount() { try { return (await studiedCards()).filter(due).length; } catch (e) { return 0; } }
function nextLessons(n) {
  return allLessons().filter(x => !state.done[x.k]).sort((a, b) => (b.l.date || '').localeCompare(a.l.date || '')).slice(0, n);
}
function reviewLesson() {
  return allLessons().filter(x => state.done[x.k]).sort((a, b) => (state.opened[a.k] || 0) - (state.opened[b.k] || 0))[0];
}
window.todayBlock = function () {
  const st = streak(), nx = nextLessons(1)[0];
  setTimeout(async () => { const e = document.getElementById('dueN'); if (e) e.textContent = await dueCount(); }, 0);
  return `<section class="today">
    <div class="tcell" onclick="go('#/today')"><div class="tbig">🔥 ${st}</div><div>أيام متتالية</div></div>
    <div class="tcell" onclick="go('#/cards')"><div class="tbig">🃏 <span id="dueN">…</span></div><div>بطاقات للمراجعة</div></div>
    <div class="tcell" onclick="go('#/stats')"><div class="tbig">📊</div><div>إحصائياتي</div></div>
  </section>
  ${nx ? `<div class="nextup" style="--c:${nx.s.color}" onclick="go('#/l/${nx.s.id}/${nx.l.n}')"><span class="tag">${nx.s.icon} ${esc(nx.s.title)}</span> <b dir="auto">التالي: ${esc(nx.l.title)}</b> ←</div>` : ''}`;
};
async function viewToday() {
  setColor(null);
  const nx = nextLessons(6), rv = reviewLesson(), dn = await dueCount(), st = streak();
  const done7 = Object.values(state.done).filter(t => Date.now() - new Date(t).getTime() < 7 * 864e5).length;
  $app.innerHTML = `<div class="crumbs"><a onclick="go('#/')">الرئيسية</a> ‹ اليوم</div>
  <h2>☀️ خطة اليوم</h2>
  <div class="today">
    <div class="tcell"><div class="tbig">🔥 ${st}</div><div>أيام متتالية</div></div>
    <div class="tcell"><div class="tbig">✅ ${done7}</div><div>دروس هذا الأسبوع</div></div>
    <div class="tcell" onclick="go('#/cards')"><div class="tbig">🃏 ${dn}</div><div>بطاقات مستحقة</div></div>
  </div>
  <h3>📥 دروس جديدة لم تدرسها</h3><div class="list">${nx.map(x => rowHtml(x, esc(x.l.date || ''))).join('') || '<div class="empty">درستَ كل شيء! 🎉</div>'}</div>
  ${rv ? `<h3>🔁 راجع درسًا قديمًا</h3><div class="list">${rowHtml(rv, 'آخر فتح: ' + (state.opened[rv.k] ? new Date(state.opened[rv.k]).toLocaleDateString('ar') : '—'))}</div>` : ''}
  ${dn ? `<div style="margin-top:14px"><button class="btn primary" onclick="go('#/cards')">🃏 ابدأ مراجعة ${dn} بطاقة</button></div>` : ''}`;
}

/* ---------- stats ---------- */
async function viewStats() {
  setColor(null);
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const vals = days.map(d => state.log[dayKey(d)] || 0), mx = Math.max(1, ...vals);
  const qv = Object.values(state.quiz), qavg = qv.length ? Math.round(qv.reduce((a, b) => a + b.last, 0) / qv.length) : null;
  const cards = await studiedCards(), mastered = cards.filter(c => (state.srs[c.id] || {}).b >= 5).length;
  const notesN = Object.values(state.notes).filter(t => (t || '').trim()).length;
  let D = 0, T = 0; SUBJECTS.forEach(s => { const x = stats(s); D += x.d; T += x.t; });
  $app.innerHTML = `<div class="crumbs"><a onclick="go('#/')">الرئيسية</a> ‹ إحصائياتي</div><h2>📊 إحصائياتي</h2>
  <div class="today">
    <div class="tcell"><div class="tbig">${D}/${T}</div><div>دروس مدروسة</div></div>
    <div class="tcell"><div class="tbig">🔥 ${streak()}</div><div>أيام متتالية</div></div>
    <div class="tcell"><div class="tbig">${qavg == null ? '—' : qavg + '%'}</div><div>معدّل الاختبارات (${qv.length})</div></div>
    <div class="tcell"><div class="tbig">${mastered}/${cards.length}</div><div>بطاقات متقنة</div></div>
    <div class="tcell"><div class="tbig">📝 ${notesN}</div><div>دروس فيها ملاحظات</div></div>
    <div class="tcell"><div class="tbig">⭐ ${Object.keys(state.fav).length}</div><div>مفضّلة</div></div>
  </div>
  <div class="panel"><h3>نشاطك في آخر 14 يومًا</h3>
    <div class="spark">${vals.map((v, i) => `<div class="sb" title="${dayKey(days[i])}: ${v}"><i style="height:${Math.round(v * 100 / mx)}%"></i><span>${days[i].getDate()}</span></div>`).join('')}</div></div>
  <div class="panel"><h3>التقدّم في كل مادة</h3>${SUBJECTS.map(s => { const x = stats(s);
    return `<div class="srow" onclick="go('#/s/${s.id}')"><span>${s.icon} ${esc(s.title)}</span><div class="bar"><i style="width:${x.p}%;background:${s.color}"></i></div><span>${x.d}/${x.t}</span></div>`; }).join('')}</div>`;
}

/* ---------- lesson page extras + routes ---------- */
window.lessonExtras = function (s, l, k) {
  return `<button class="btn ${state.fav[k] ? 'star' : ''}" id="favBtn" onclick="toggleFav('${k}')">${state.fav[k] ? '⭐ مفضّل' : '☆ مفضّلة'}</button>
    <button class="btn" id="ttsBtn" onclick="toggleSpeak()">🔊 استمع</button>
    <button class="btn" onclick="startQuiz('${s.id}','${l.n}')">🧠 اختبرني${state.quiz[k] ? ' (' + state.quiz[k].best + '%)' : ''}</button>`;
};
window.extraRoute = function (h) {
  if (h[0] === 'today') { viewToday(); return true; }
  if (h[0] === 'cards') { viewCards(h[1]); return true; }
  if (h[0] === 'stats') { viewStats(); return true; }
  if (h[0] === 'fav') { viewFav(); return true; }
  return false;
};
})();
