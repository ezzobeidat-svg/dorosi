/**
 * دروسي – مزامنة الدروس من Gmail إلى GitHub Pages
 * ---------------------------------------------------
 * 1) ضع في إعدادات المشروع (Project Settings ← Script properties):
 *      GITHUB_TOKEN = رمز GitHub (Fine-grained, Contents: Read and write)
 *      GITHUB_REPO  = اسم-المستخدم/dorosi
 * 3) شغّل syncLessons (يجمع كل الدروس). إذا كانت كثيرة شغّله مرة ثانية حتى يكتب "اكتمل".
 * 4) شغّل installTrigger مرة واحدة (مزامنة تلقائية كل ساعة للدروس الجديدة).
 */

const CFG = {
  QUERY: 'from:ezzobeidat@gmail.com to:ezzob1995@gmail.com',  // يعمل من الحسابين: المرسِل والمستقبِل
  BRANCH: 'main',
  MAX_SECONDS: 240,          // يتوقف قبل حد الـ 6 دقائق في Apps Script ويكمل في التشغيل التالي
};

// كل مادة: كيف نعرف دروسها من عنوان الرسالة. (\d+) = رقم الدرس، (.+) = عنوانه
const SUBJECTS = [
  { id: 'philosophy',    title: 'الفلسفة',                  icon: '🏛️', color: '#7c3aed', desc: 'برنامج 5 سنوات من الصفر – كل أربعاء', re: /^درس الفلسفة رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'history',       title: 'تاريخ العالم',              icon: '🌍', color: '#b45309', desc: 'درس قصير بالترتيب الزمني – كل سبت', re: /^درس تاريخ العالم رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'negotiation',   title: 'التفاوض بالعبرية',           icon: '🤝', color: '#0d9488', desc: 'משא ומתן – كل اثنين', re: /^درس التفاوض بالعبرية رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'management',    title: 'الإدارة',                   icon: '🏥', color: '#2563eb', desc: 'ניהול – الطريق لمدير تمريض', re: /^שיעור ניהול (\d+)\/\d+\s*[–—-]\s*(.+?)(?:\s*\|.*)?$/ },
  { id: 'leadership',    title: 'القيادة',                   icon: '🧭', color: '#ca8a04', desc: 'מנהיגות – شهريًا', re: /^שיעור מנהיגות #?(\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'bar',           title: 'امتحان نقابة المحامين',       icon: '⚖️', color: '#be123c', desc: 'בחינת הלשכה – كل خميس', re: /^שיעור הכנה לבחינת הלשכה מס['׳]?\s*(\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'canada',        title: 'الامتحانات الكندية',         icon: '🍁', color: '#ea580c', desc: 'NCLEX-RN + CSMLS – سؤالان يوميًا', re: /^Canada Exam Prep\s*[–—-]\s*Day\s*(\d+)\s*\|\s*(.+)$/i },
  { id: 'storytelling',  title: 'فن السرد القصصي',           icon: '📖', color: '#0891b2', desc: 'Storytelling – شهريًا', re: /^درس فن السرد(?: القصصي)? رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'relationships', title: 'العلاقات والزواج',           icon: '💞', color: '#db2777', desc: 'كل ثلاثاء', re: /^درس العلاقات والزواج رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'drawing',       title: 'الرسم',                     icon: '✏️', color: '#16a34a', desc: 'رسم الإنسان من الصفر – كل جمعة', re: /^درس الرسم رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'presence',      title: 'الشخصية والحضور',            icon: '🎤', color: '#4338ca', desc: 'الثقة والصوت والكلام الواثق – شهريًا', re: /^درس الشخصية والحضور رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'jung',          title: 'كارل يونغ',                 icon: '🧠', color: '#a21caf', desc: 'سلسلة من 8 دروس – الفكر والتاريخ والمقولات الموثّقة', re: /^درس كارل يونغ رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'psych-meds', title: 'الأدوية النفسية', icon: '💊', color: '#0d9488', desc: 'دواء نفسي كل يوم حسب المجموعات', re: /^درس الأدوية النفسية رقم (\d+)\s*[–—-]\s*(.+)$/ },
  { id: 'english-grammar', title: 'قواعد الإنجليزية', icon: '🇬🇧', color: '#0284c7', desc: 'قاعدة يومية + 10 أمثلة مترجمة', re: /^درس قواعد الإنجليزية رقم (\d+)\s*[–—-]\s*(.+)$/ },
];
// أي رسالة عنوانها "درس ... رقم N – ..." ولم تُعرَّف فوق، تُنشأ لها مادة تلقائيًا
const GENERIC = /^درس (.+?) رقم (\d+)\s*[–—-]\s*(.+)$/;
const PART_RE = /[\(\[]?\s*(?:חלק|الجزء|part)\s*(\d+)\s*(?:מתוך|من|of)\s*(\d+)\s*[\)\]]?/i;

/* ======================= الأوامر ======================= */

function syncLessons() {
  const t0 = Date.now();
  const current = readRepoJson_('data/subjects.json') || { subjects: [] };
  const old = {};
  current.subjects.forEach(s => (s.lessons || []).forEach(l => old[s.id + '/' + l.n] = l));

  // 1) اجمع عناوين كل الرسائل (سريع، بدون نصوص)
  const groups = {}, autoSubj = {};
  for (let start = 0; ; start += 100) {
    const threads = GmailApp.search(CFG.QUERY, start, 100);
    if (!threads.length) break;
    GmailApp.getMessagesForThreads(threads).forEach(msgs => msgs.forEach(m => {
      const info = parseSubject_(m.getSubject(), autoSubj);
      if (!info) return;
      const key = info.subj.id + '/' + info.n;
      (groups[key] = groups[key] || { subj: info.subj, n: info.n, title: info.title, items: [] })
        .items.push({ m: m, id: m.getId(), date: m.getDate(), part: info.part, title: info.title });
    }));
  }

  // 2) لكل درس: اختر الرسائل الصحيحة، وارفع فقط ما تغيّر
  const files = [], done = {};
  let pending = 0;
  Object.keys(groups).forEach(key => {
    const g = groups[key], chosen = choose_(g.items);
    const sig = chosen.map(i => i.date.getTime()).join(','); // نفس القيمة في حساب المرسِل والمستقبِل
    const file = pad_(g.n, g.subj.id === 'canada' ? 3 : 2) + '.html';
    const entry = { n: g.n, title: chosen[0].title, date: Utilities.formatDate(chosen[0].date, 'Asia/Jerusalem', 'yyyy-MM-dd'), file: file, sig: sig };
    if (old[key] && (old[key].sig === sig || old[key].locked)) { /* locked = درس أُعيدت كتابته يدويًا */ done[key] = Object.assign({}, old[key], { title: entry.title }); return; }
    if ((Date.now() - t0) / 1000 > CFG.MAX_SECONDS) { pending++; if (old[key]) done[key] = old[key]; return; }
    const html = buildHtml_(chosen);
    files.push({ path: 'lessons/' + g.subj.id + '/' + file, content: html });
    try { saveToDrive_(g.subj, entry, html); } catch (e) { Logger.log('Drive: ' + e); }
    done[key] = entry;
  });

  // الدروس المحفوظة سابقًا تبقى دائمًا، حتى لو حُذفت رسائلها من البريد
  Object.keys(old).forEach(k => { if (!done[k]) done[k] = old[k]; });

  // 3) ابنِ الفهرس
  const all = SUBJECTS.concat(Object.keys(autoSubj).map(k => autoSubj[k]));
  const known = {}; all.forEach(s => known[s.id] = 1);
  current.subjects.forEach(s => { if (!known[s.id]) all.push({ id: s.id, title: s.title, icon: s.icon, color: s.color, desc: s.desc }); });
  const index = { updated: new Date().toISOString(), subjects: all.map(s => ({
    id: s.id, title: s.title, icon: s.icon, color: s.color, desc: s.desc || '',
    lessons: Object.keys(done).filter(k => k.split('/')[0] === s.id).map(k => done[k]).sort((a, b) => a.n - b.n)
  })).filter(s => s.lessons.length) };
  files.push({ path: 'data/subjects.json', content: JSON.stringify(index, null, 1) });

  const changed = files.length - 1;
  if (changed > 0 || JSON.stringify(current.subjects) !== JSON.stringify(index.subjects)) {
    commit_(files, 'مزامنة الدروس: ' + changed + ' درس');
  }
  const total = Object.keys(done).length;
  const msg = pending ? ('رُفع ' + changed + ' درسًا. بقي ' + pending + ' – شغّل syncLessons مرة أخرى.')
                      : ('اكتمل ✅ – ' + total + ' درسًا في الموقع (' + changed + ' جديد/محدّث).');
  Logger.log(msg);
  return msg;
}

// ملاحظة: الموقع نفسه مرفوع مسبقًا في المستودع، فلا حاجة لرفعه من هنا.
// (HtmlService يغيّر بعض الرموز في الملف، لذلك أُلغيت دالة installSite.)

function installTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncLessons').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncLessons').timeBased().everyHours(1).create();
  Logger.log('سيتم فحص الدروس الجديدة كل ساعة ✅');
}

/* ======================= تحليل الرسائل ======================= */

function parseSubject_(raw, autoSubj) {
  let s = String(raw || '').replace(/^\s*((re|fwd?|fw)\s*:\s*)+/i, '').trim();
  let part = null;
  const pm = s.match(PART_RE);
  if (pm) { part = +pm[1]; s = s.replace(PART_RE, '').replace(/\s*[|–—-]\s*$/, '').trim(); }
  for (const subj of SUBJECTS) {
    const m = s.match(subj.re);
    if (m) return { subj: subj, n: +m[1], title: clean_(m[2]), part: part };
  }
  const g = s.match(GENERIC);
  if (g) {
    const name = g[1].trim(), id = 'x' + hash_(name).slice(0, 6);
    autoSubj[id] = autoSubj[id] || { id: id, title: name, icon: '📘', color: '#475569', desc: '' };
    return { subj: autoSubj[id], n: +g[2], title: clean_(g[3]), part: part };
  }
  return null;
}

function choose_(items) {
  items.sort((a, b) => b.date - a.date);
  const latest = items[0];
  if (!latest.part) return [latest];                     // آخر نسخة كاملة تكفي
  const byPart = {};
  items.filter(i => i.part).forEach(i => { if (!byPart[i.part]) byPart[i.part] = i; }); // الأحدث لكل جزء
  return Object.keys(byPart).sort((a, b) => a - b).map(k => byPart[k]);
}

function buildHtml_(chosen) {
  return chosen.map(i => {
    const m = i.m;
    let out = cleanHtml_(m.getBody());
    m.getAttachments({ includeInlineImages: false }).forEach(a => {
      if (/\.html?$/i.test(a.getName())) {
        const txt = a.getDataAsString('UTF-8');
        if ((txt.match(/\?{4,}/g) || []).length < 20) out += '\n<hr class="part">\n' + cleanHtml_(txt); // تجاهل الملفات التالفة
      }
    });
    return out;
  }).join('\n<hr class="part">\n');
}

function cleanHtml_(h) {
  h = String(h || '');
  const styles = [];
  h.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, css) => { styles.push(scopeCss_(css)); return ''; });
  const b = h.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (b) h = b[1];
  h = h.replace(/<(script|style|title|head|iframe|object)[\s\S]*?<\/\1>/gi, '')
       .replace(/<(meta|link|base|embed)[^>]*>/gi, '')
       .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
       .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  return (styles.length ? '<style>' + styles.join('\n') + '</style>\n' : '') + '<div class="raw-in">' + h.trim() + '</div>';
}

// يحصر تنسيقات الدرس داخل الدرس فقط حتى لا تغيّر شكل الموقع
function scopeCss_(css) {
  return css.replace(/(^|[{}])\s*([^{}@\s][^{}]*)\{/g, (m, pre, sel) =>
    pre + ' ' + sel.split(',').map(x => {
      x = x.trim(); if (!x || /^(from|to|\d+%)$/.test(x)) return x;
      x = x.replace(/^(html|body|:root)\b\s*/, '');
      return '.lesson .raw-in' + (x ? ' ' + x : '');
    }).join(', ') + '{');
}

function clean_(t) { return String(t).replace(/\s+/g, ' ').replace(/[\s|–—-]+$/, '').trim(); }
function pad_(n, w) { return ('000' + n).slice(-w); }
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join(''); }

/* ======================= Google Drive (نسخة محفوظة) ======================= */

function driveFolder_(name, parent) {
  const it = parent ? parent.getFoldersByName(name) : DriveApp.getRootFolder().getFoldersByName(name);
  return it.hasNext() ? it.next() : (parent ? parent.createFolder(name) : DriveApp.createFolder(name));
}

function saveToDrive_(subj, entry, html) {
  const folder = driveFolder_(subj.title, driveFolder_('دروسي'));
  const prefix = entry.file.replace('.html', '') + ' - ';
  const ex = folder.getFiles();
  while (ex.hasNext()) { const f = ex.next(); if (f.getName().indexOf(prefix) === 0) f.setTrashed(true); }
  const name = prefix + entry.title.replace(/[\\\/:*?"<>|]/g, ' ').slice(0, 120) + '.html';
  folder.createFile(name, '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    entry.title.replace(/</g, '&lt;') + '</title><style>body{font-family:Tahoma,Arial,sans-serif;max-width:760px;margin:20px auto;padding:0 12px;line-height:1.8}</style></head><body class="lesson">' +
    html + '</body></html>', MimeType.HTML);
}

/* ======================= GitHub ======================= */

function gh_(method, path, payload) {
  const p = PropertiesService.getScriptProperties();
  const repo = p.getProperty('GITHUB_REPO'), token = p.getProperty('GITHUB_TOKEN');
  if (!repo || !token) throw new Error('أضف GITHUB_TOKEN و GITHUB_REPO في Script properties');
  const opt = { method: method, muteHttpExceptions: true, headers: {
    Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  const r = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + path, opt);
  const code = r.getResponseCode();
  if (code === 404 && method === 'get') return null;
  if (code >= 300) throw new Error(method.toUpperCase() + ' ' + path + ' → ' + code + ': ' + r.getContentText().slice(0, 300));
  return r.getContentText() ? JSON.parse(r.getContentText()) : {};
}

function readRepoJson_(path) {
  const f = gh_('get', '/contents/' + path + '?ref=' + CFG.BRANCH);
  if (!f || !f.content) return null;
  try { return JSON.parse(Utilities.newBlob(Utilities.base64Decode(f.content.replace(/\n/g, ''))).getDataAsString('UTF-8')); }
  catch (e) { return null; }
}

function commit_(files, message) {
  const ref = gh_('get', '/git/ref/heads/' + CFG.BRANCH);
  if (!ref) throw new Error('المستودع فارغ – أنشئه مع ملف README أولًا');
  const base = gh_('get', '/git/commits/' + ref.object.sha);
  const tree = files.map(f => ({ path: f.path, mode: '100644', type: 'blob',
    sha: gh_('post', '/git/blobs', { content: Utilities.base64Encode(f.content, Utilities.Charset.UTF_8), encoding: 'base64' }).sha }));
  const t = gh_('post', '/git/trees', { base_tree: base.tree.sha, tree: tree });
  const c = gh_('post', '/git/commits', { message: message, tree: t.sha, parents: [ref.object.sha] });
  gh_('patch', '/git/refs/heads/' + CFG.BRANCH, { sha: c.sha });
}
