// App State
let selectedCourseId = 'M1-R5.1';
let activeHubTab = 'notes';
let currentCourseFilter = 'all';
let currentNote = null;
let pendingNoteId = null;

// CBT State
let cbtList = [], cbtIdx = 0, cbtAnswers = [], cbtMarked = [], cbtLang = 'hi';
let cbtDurationSec = 900, cbtTimeLeft = 900, cbtTimerId = null, cbtTitle = '';
let searchHits = [];

// Helpers
const getProfile = () => JSON.parse(localStorage.getItem('aadi_student_profile') || 'null');
const saveProfile = (p) => localStorage.setItem('aadi_student_profile', JSON.stringify(p));
const escapeHtml = (str) => String(str || '').replace(/[&<>"']/g, m => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[m]));
const escapeJsSingle = (str) => String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

function initBrandLogos() {
  const savedLogo = localStorage.getItem('aadi_custom_logo');
  document.querySelectorAll('.brand-logo-box').forEach(box => {
    box.innerHTML = savedLogo
      ? `<img src="${escapeHtml(savedLogo)}" alt="Aadi Computer Lab" class="w-full h-full object-contain rounded-lg" />`
      : BRAND_LOGO_SVG;
  });
}

let toastTimer = null;
function showToast(msg) {
  const box = document.getElementById('toastBox');
  if (!box) return;
  box.textContent = msg;
  box.classList.remove('opacity-0');
  box.classList.add('opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.classList.remove('opacity-100');
    box.classList.add('opacity-0');
  }, 2600);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

// Theme Toggle
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('aadi_theme', isDark ? 'dark' : 'light');
  const icon = document.getElementById('themeIcon');
  if (icon) icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}
if (localStorage.getItem('aadi_theme') === 'dark') {
  document.documentElement.classList.add('dark');
  const icon = document.getElementById('themeIcon');
  if (icon) icon.className = 'fa-solid fa-sun';
}

// ==================== STRICT VIEW-ONLY WATERMARK HELPER ====================
function updateReaderWatermark() {
  const grid = document.getElementById('readerWatermarkGrid');
  if (!grid) return;
  const prof = getProfile();
  const label = prof
    ? `${escapeHtml(prof.name)} • +91 ${escapeHtml(prof.mobile)}`
    : 'AADI COMPUTER LAB • VIEW ONLY';
  grid.innerHTML = `
    <span>${label}</span>
    <span>DO NOT DOWNLOAD / COPY</span>
    <span>${label}</span>
    <span>AADI COMPUTER LAB</span>
    <span>${label}</span>
    <span>PROTECTED CONTENT</span>
  `;
}

// ==================== RENDER COURSES & 6-OPTION COURSE HUB ====================
function renderCourses(filter = currentCourseFilter) {
  currentCourseFilter = filter;
  const grid = document.getElementById('coursesGrid');
  if (!grid) return;
  const list = filter === 'all' ? COURSES : COURSES.filter(c => c.cat === filter);
  grid.innerHTML = list.map((c, idx) => {
    const active = c.id === selectedCourseId;
    return `
      <div onclick="selectCourse('${escapeJsSingle(c.id)}', true)" style="animation-delay:${idx * 55}ms" class="tab-animate card-lift cursor-pointer rounded-3xl bg-white dark:bg-slate-900 p-6 border-2 ${active ? 'border-indigo-600 dark:border-indigo-400 shadow-xl shadow-indigo-500/15' : 'border-slate-200 dark:border-slate-800 shadow-sm'} flex flex-col justify-between group">
        <div>
          <div class="flex items-center justify-between mb-4">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${c.accent} text-white flex items-center justify-center text-xl shadow-md group-hover:scale-110 transition-transform">
              <i class="${c.icon}"></i>
            </div>
            <span class="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-indigo-600 dark:text-indigo-400">${c.chapters.length} Chapters</span>
          </div>
          <h3 class="text-lg font-extrabold leading-snug">${escapeHtml(c.title)}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">Chapter-wise Notes, MCQ, Test Series, Mock Test, Book &amp; Paid Packs.</p>
        </div>
        <div class="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold">
          <span class="text-slate-500 dark:text-slate-400">${active ? 'Currently Open' : 'Click to Explore'}</span>
          <span class="text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform inline-flex items-center">Explore <i class="fa-solid fa-arrow-right ml-1"></i></span>
        </div>
      </div>
    `;
  }).join('');
}

function filterCourses(cat) {
  document.querySelectorAll('.course-filter-btn').forEach(btn => {
    const active = btn.dataset.filter === cat;
    btn.className = active
      ? 'course-filter-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 text-white shadow-sm transition'
      : 'course-filter-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition';
  });
  renderCourses(cat);
}

function selectCourse(courseId, shouldScroll = false) {
  selectedCourseId = courseId;
  const course = COURSES.find(c => c.id === courseId) || COURSES[0];
  document.getElementById('hubBadge').textContent = course.id;
  document.getElementById('hubCount').textContent = `${course.chapters.length} Chapters`;
  document.getElementById('hubTitle').textContent = course.title;
  document.getElementById('hubFullCbtBtn').onclick = () => startCBTExam(course.id, `${course.id} Full CBT Mock Exam`, 90);

  renderHubContent();
  renderCourses(currentCourseFilter);

  if (shouldScroll) {
    const hub = document.getElementById('courseHub');
    hub.classList.add('visible');
    hub.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function switchCourseTab(tab) {
  activeHubTab = tab;
  document.querySelectorAll('.hub-tab-btn').forEach(btn => {
    const active = btn.dataset.hubtab === tab;
    btn.className = active
      ? 'hub-tab-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 bg-indigo-600 text-white shadow-md'
      : 'hub-tab-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700';
  });
  renderHubContent();
}

function openChapterNote(courseId, chIdx) {
  const course = COURSES.find(c => c.id === courseId) || COURSES[0];
  const chName = course.chapters[chIdx] || `Chapter ${chIdx + 1}`;
  currentNote = {
    id: `ch_${courseId}_${chIdx}`,
    course: course.id,
    lang: 'Hindi / English',
    price: 0,
    title: `${course.id} — Ch ${chIdx + 1}: ${chName} (Notes)`,
    content: `=== AADI COMPUTER LAB | ${course.id} CHAPTER NOTES ===\nChapter ${chIdx + 1}: ${chName}\n\n1. Key Concepts (मुख्य बिंदु):\n• Complete NIELIT R5.1 syllabus overview for "${chName}".\n• Focus on definitions, shortcut keys, practical syntax, and previous year questions.\n\n2. Practice Next:\n• Attempt Chapter ${chIdx + 1} MCQ Test & Chapter Test Series right after reading these notes.\n\n— Aadi Computer Lab (Director: Adrsh | Menhdawal, Sant Kabir Nagar)`
  };
  document.getElementById('readerTitle').textContent = currentNote.title;
  document.getElementById('readerBody').textContent = currentNote.content;
  updateReaderWatermark();
  openModal('noteReaderModal');
}

function startChapterExam(courseId, chIdx, kind, minutes) {
  const course = COURSES.find(c => c.id === courseId) || COURSES[0];
  const chName = course.chapters[chIdx] || `Chapter ${chIdx + 1}`;
  startCBTExam(course.id, `Ch ${chIdx + 1} ${kind}: ${chName}`, minutes);
}

function renderHubContent() {
  const course = COURSES.find(c => c.id === selectedCourseId) || COURSES[0];
  const grid = document.getElementById('hubContentGrid');
  grid.classList.remove('tab-animate');
  void grid.offsetWidth;
  grid.classList.add('tab-animate');

  if (activeHubTab === 'notes') {
    const freeNotes = NOTES.filter(n => n.course === course.id && n.price === 0);
    const featHtml = freeNotes.map(n => `
      <div class="card-lift p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col justify-between gap-3">
        <div>
          <span class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold uppercase">View-Only • ${escapeHtml(n.lang)}</span>
          <h4 class="font-bold text-sm mt-2">${escapeHtml(n.title)}</h4>
        </div>
        <button type="button" onclick="openNote('${escapeJsSingle(n.id)}')" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition">👁 Read Notes</button>
      </div>
    `).join('');

    const chHtml = course.chapters.map((ch, idx) => `
      <div class="card-lift p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3">
        <div>
          <span class="text-[11px] font-extrabold uppercase text-teal-600 dark:text-teal-400">Chapter ${idx + 1} Notes</span>
          <h4 class="font-bold text-sm mt-1">${escapeHtml(ch)}</h4>
          <p class="text-[11px] text-slate-500 mt-1">View-Only Hindi + English Notes</p>
        </div>
        <button type="button" onclick="openChapterNote('${escapeJsSingle(course.id)}', ${idx})" class="w-full py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-600 text-teal-700 dark:text-teal-300 hover:text-white font-bold text-xs transition">Read Chapter Notes</button>
      </div>
    `).join('');
    grid.innerHTML = featHtml + chHtml;
  } else if (activeHubTab === 'mcq') {
    grid.innerHTML = course.chapters.map((ch, idx) => `
      <div class="card-lift p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3">
        <div>
          <span class="text-[11px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">Chapter ${idx + 1} MCQ</span>
          <h4 class="font-bold text-sm mt-1">${escapeHtml(ch)}</h4>
          <p class="text-[11px] text-slate-500 mt-1">Bilingual Hindi / English • 15 Min Practice</p>
        </div>
        <button type="button" onclick="startChapterExam('${escapeJsSingle(course.id)}', ${idx}, 'MCQ', 15)" class="w-full py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 hover:text-white font-bold text-xs transition">Start Chapter MCQ (15m)</button>
      </div>
    `).join('');
  } else if (activeHubTab === 'testseries') {
    grid.innerHTML = course.chapters.map((ch, idx) => `
      <div class="card-lift p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3">
        <div>
          <span class="text-[11px] font-extrabold uppercase text-purple-600 dark:text-purple-400">Chapter ${idx + 1} Test Series</span>
          <h4 class="font-bold text-sm mt-1">${escapeHtml(ch)}</h4>
          <p class="text-[11px] text-slate-500 mt-1">Timed 30 Min CBT Test + Review</p>
        </div>
        <button type="button" onclick="startChapterExam('${escapeJsSingle(course.id)}', ${idx}, 'Test Series', 30)" class="w-full py-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-600 text-purple-700 dark:text-purple-300 hover:text-white font-bold text-xs transition">Start Test Series (30m)</button>
      </div>
    `).join('');
  } else if (activeHubTab === 'mocktest') {
    const sets = TEST_SETS.filter(t => t.course === course.id);
    grid.innerHTML = sets.length ? sets.map(t => {
      const cnt = t.questions ? t.questions.length : CORE_MCQS.filter(m => m.course === t.courseFilter).length;
      return `
        <div class="card-lift p-5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border-2 border-indigo-400 flex flex-col justify-between gap-3">
          <div>
            <span class="px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-extrabold uppercase">${escapeHtml(t.badge)} • ${cnt} Qs</span>
            <h4 class="font-extrabold text-sm mt-2">${escapeHtml(t.title)}</h4>
            <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-1">${escapeHtml(t.desc)}</p>
          </div>
          <button type="button" onclick="startTestSet('${escapeJsSingle(t.id)}')" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition shadow">Start Mock Test (${t.duration}m)</button>
        </div>
      `;
    }).join('') : `<div class="col-span-full text-center py-8 text-sm text-slate-500">Mock Tests for ${escapeHtml(course.id)} coming soon!</div>`;
  } else if (activeHubTab === 'bookpaid') {
    const waLink = `https://wa.me/919888993597?text=${encodeURIComponent('Hello Aadi Computer Lab! Mujhe ' + course.id + ' ki Paid Book / E-Book kharidni hai.')}`;
    grid.innerHTML = `
      <div class="card-lift p-5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-slate-900 border-2 border-rose-300 dark:border-rose-700 flex flex-col justify-between gap-3">
        <div>
          <div class="flex justify-between items-center mb-2">
            <span class="px-2.5 py-0.5 rounded-lg bg-rose-500 text-white text-[11px] font-extrabold">BOOK PAID • ₹199</span>
            <span class="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">Hindi + English</span>
          </div>
          <h4 class="font-extrabold text-sm">${escapeHtml(course.id)} Complete Theory &amp; MCQ Book</h4>
          <p class="text-[11px] text-slate-500 mt-1">All ${course.chapters.length} Chapters Covered • Updated NIELIT R5.1 Pattern</p>
        </div>
        <a href="${waLink}" target="_blank" rel="noopener" class="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs text-center transition shadow">
          <i class="fa-brands fa-whatsapp mr-1"></i> Buy Book via WhatsApp
        </a>
      </div>
    `;
  } else if (activeHubTab === 'paid') {
    const paid = NOTES.filter(n => n.course === course.id && n.price > 0);
    const unlocked = getProfile()?.unlockedNotes || [];
    grid.innerHTML = paid.length ? paid.map(n => {
      const isUnl = unlocked.includes(n.id);
      return `
        <div class="card-lift p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-slate-900 border-2 ${isUnl ? 'border-emerald-500' : 'border-amber-300 dark:border-amber-700'} flex flex-col justify-between gap-3">
          <div>
            <div class="flex justify-between items-center mb-2">
              <span class="px-2.5 py-0.5 rounded-lg bg-amber-500 text-white text-[11px] font-extrabold">PREMIUM • ₹${n.price}</span>
              <span class="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">${escapeHtml(n.lang)}</span>
            </div>
            <h4 class="font-extrabold text-sm">${escapeHtml(n.title)}</h4>
            <p class="text-[11px] text-slate-500 mt-1">View-Only Notes + Repeated Exam MCQs</p>
          </div>
          <button type="button" onclick="openNote('${escapeJsSingle(n.id)}')" class="w-full py-2.5 rounded-xl font-bold text-xs transition ${isUnl ? 'bg-emerald-600 text-white' : 'bg-amber-500 hover:bg-amber-600 text-white shadow'}">
            ${isUnl ? '👁 Open Unlocked Pack' : `🔒 Unlock Pack for ₹${n.price}`}
          </button>
        </div>
      `;
    }).join('') : `<div class="col-span-full text-center py-8 text-sm text-slate-500">Paid Packs for ${escapeHtml(course.id)} coming soon!</div>`;
  }
}

// ==================== RENDER TEST SERIES ====================
function renderTestSeries(courseFilter = 'all') {
  const list = courseFilter === 'all' ? TEST_SETS : TEST_SETS.filter(t => t.course === courseFilter);
  document.getElementById('testSeriesGrid').innerHTML = list.map(t => {
    const cnt = t.questions ? t.questions.length : CORE_MCQS.filter(m => m.course === t.courseFilter).length;
    return `
      <div class="card-lift rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-extrabold">${escapeHtml(t.badge)}</span>
            <span class="text-xs font-bold text-slate-500">${cnt} Qs • ${t.duration}m</span>
          </div>
          <h3 class="font-extrabold text-base leading-snug">${escapeHtml(t.title)}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1.5">${escapeHtml(t.desc)}</p>
        </div>
        <button type="button" onclick="startTestSet('${escapeJsSingle(t.id)}')" class="btn-glow w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">Start Bilingual CBT Test →</button>
      </div>
    `;
  }).join('');
}

function filterTestSeries(cat, btn) {
  document.querySelectorAll('.ts-filter-btn').forEach(b => {
    b.className = 'ts-filter-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
  });
  btn.className = 'ts-filter-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white';
  renderTestSeries(cat);
}

// ==================== REAL NIELIT CBT ENGINE ====================
function startTestSet(setId) {
  const set = TEST_SETS.find(t => t.id === setId);
  if (!set) return;
  const qs = set.questions ? [...set.questions] : CORE_MCQS.filter(m => m.course === set.courseFilter);
  launchCBT(qs, set.title, set.duration);
}

function startCBTExam(courseId, title, minutes = 15) {
  let qs = [];
  if (courseId === 'ALL') qs = [...CORE_MCQS, ...M4_SET9_QUESTIONS.slice(0, 10)];
  else if (courseId === 'M4-R5.1') qs = [...M4_SET9_QUESTIONS];
  else {
    qs = CORE_MCQS.filter(m => m.course === courseId);
    if (!qs.length) qs = [...CORE_MCQS];
  }
  launchCBT(qs, title, minutes);
}

function launchCBT(questions, title, minutes) {
  if (!Array.isArray(questions) || !questions.length) {
    showToast('No questions available for this test.');
    return;
  }
  cbtList = questions; cbtTitle = title; cbtIdx = 0;
  cbtAnswers = new Array(questions.length).fill(null);
  cbtMarked = new Array(questions.length).fill(false);
  cbtDurationSec = minutes * 60; cbtTimeLeft = cbtDurationSec;
  document.getElementById('cbtExamTitle').textContent = title;
  document.getElementById('cbtActiveView').classList.remove('hidden');
  document.getElementById('cbtResultView').classList.add('hidden');
  document.body.style.overflow = 'hidden';
  openModal('cbtModal');
  clearInterval(cbtTimerId); updateTimerText();
  cbtTimerId = setInterval(() => { cbtTimeLeft--; updateTimerText(); if (cbtTimeLeft <= 0) submitCBTExam(); }, 1000);
  renderCBTQuestion();
}

function toggleBrowserFullscreen() {
  const btn = document.getElementById('cbtFsBtn');
  const modal = document.getElementById('cbtModal');
  if (!document.fullscreenElement) {
    if (modal.requestFullscreen) modal.requestFullscreen().then(() => btn.innerHTML = '<i class="fa-solid fa-compress"></i>').catch(() => {});
  } else {
    document.exitFullscreen().then(() => btn.innerHTML = '<i class="fa-solid fa-expand"></i>').catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  const btn = document.getElementById('cbtFsBtn');
  if (btn) btn.innerHTML = document.fullscreenElement ? '<i class="fa-solid fa-compress"></i>' : '<i class="fa-solid fa-expand"></i>';
});

function updateTimerText() {
  const m = String(Math.floor(Math.max(0, cbtTimeLeft) / 60)).padStart(2, '0');
  const s = String(Math.max(0, cbtTimeLeft) % 60).padStart(2, '0');
  document.getElementById('cbtTimer').textContent = `⏱ ${m}:${s}`;
}

function toggleCBTLang() {
  cbtLang = cbtLang === 'hi' ? 'en' : 'hi';
  document.getElementById('cbtLangBtn').textContent = cbtLang === 'hi' ? '🌐 Switch to English' : '🌐 हिंदी में देखें';
  renderCBTQuestion();
}

function renderCBTQuestion() {
  const item = cbtList[cbtIdx];
  document.getElementById('cbtQNum').textContent = `Q ${cbtIdx + 1} / ${cbtList.length}`;
  document.getElementById('cbtCourseTag').textContent = `${item.course} • ${item.id || ''}`;
  const badge = document.getElementById('cbtQBadge');
  if (item.year) { badge.textContent = item.year; badge.classList.remove('hidden'); } else badge.classList.add('hidden');
  document.getElementById('cbtQuestionText').textContent = cbtLang === 'hi' ? (item.hi || item.en) : (item.en || item.hi);
  const codeEl = document.getElementById('cbtCodeBlock');
  if (item.code) { codeEl.textContent = item.code; codeEl.classList.remove('hidden'); } else codeEl.classList.add('hidden');
  const chosen = cbtAnswers[cbtIdx];
  document.getElementById('cbtOptionsBox').innerHTML = item.opts.map((opt, idx) => {
    const selected = chosen === idx;
    return `<button type="button" onclick="selectCBTOption(${idx})" class="w-full text-left p-4 rounded-xl border-2 font-semibold text-sm sm:text-base transition flex items-center gap-3 ${selected ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"><span class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold ${selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}">${String.fromCharCode(65 + idx)}</span><span>${escapeHtml(opt)}</span></button>`;
  }).join('');
  document.getElementById('cbtPrevBtn').disabled = cbtIdx === 0;
  document.getElementById('cbtNextBtn').textContent = cbtIdx === cbtList.length - 1 ? 'Save & Finish' : 'Save & Next →';
  renderCBTPalette();
}

function selectCBTOption(idx) { cbtAnswers[cbtIdx] = idx; renderCBTQuestion(); }
function cbtClearOption() { cbtAnswers[cbtIdx] = null; renderCBTQuestion(); }
function cbtMarkReview() { cbtMarked[cbtIdx] = !cbtMarked[cbtIdx]; cbtNext(); }
function cbtPrev() { if (cbtIdx > 0) { cbtIdx--; renderCBTQuestion(); } }
function cbtNext() { if (cbtIdx < cbtList.length - 1) { cbtIdx++; renderCBTQuestion(); } else submitCBTExam(); }

function renderCBTPalette() {
  document.getElementById('cbtPalette').innerHTML = cbtList.map((_, idx) => {
    let cls = 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200';
    if (cbtMarked[idx]) cls = 'bg-purple-500 text-white';
    else if (cbtAnswers[idx] !== null) cls = 'bg-emerald-500 text-white';
    if (idx === cbtIdx) cls += ' ring-2 ring-indigo-600 ring-offset-1';
    return `<button type="button" onclick="cbtIdx=${idx}; renderCBTQuestion();" class="h-10 rounded-lg text-xs font-extrabold transition ${cls}">${idx + 1}</button>`;
  }).join('');
}

function submitCBTExam() {
  clearInterval(cbtTimerId);
  let correct = 0, wrong = 0, skipped = 0;
  cbtList.forEach((q, idx) => {
    if (cbtAnswers[idx] === null) skipped++;
    else if (cbtAnswers[idx] === q.ans) correct++;
    else wrong++;
  });
  const total = cbtList.length || 1;
  const pct = Math.round((correct / total) * 100);
  document.getElementById('resScore').textContent = `${correct} / ${cbtList.length}`;
  document.getElementById('resPct').textContent = `${pct}%`;
  document.getElementById('resCorrect').textContent = correct;
  document.getElementById('resWrong').textContent = wrong;
  document.getElementById('resSkipped').textContent = skipped;
  document.getElementById('resHeadline').textContent = pct >= 75 ? '🎉 Outstanding Performance!' : 'Test Completed — Review Answers Below';
  const certBtn = document.getElementById('resCertBtn');
  if (pct >= 75) certBtn.classList.remove('hidden'); else certBtn.classList.add('hidden');
  const prof = getProfile();
  if (prof) { prof.tests = (prof.tests || 0) + 1; saveProfile(prof); renderProfileUI(); }
  document.getElementById('cbtActiveView').classList.add('hidden');
  document.getElementById('cbtResultView').classList.remove('hidden');
  renderReviewList('all');
}

function renderReviewList(mode) {
  document.querySelectorAll('.rev-tab-btn').forEach(b => {
    b.className = b.dataset.rev === mode ? 'rev-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white' : 'rev-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800';
  });
  const items = cbtList.map((q, idx) => ({ q, idx, ans: cbtAnswers[idx] })).filter(x => {
    if (mode === 'wrong') return x.ans !== null && x.ans !== x.q.ans;
    if (mode === 'correct') return x.ans === x.q.ans;
    return true;
  });
  document.getElementById('cbtReviewList').innerHTML = items.length ? items.map(({ q, idx, ans }) => {
    const isCorrect = ans === q.ans, isSkipped = ans === null;
    const border = isSkipped ? 'border-slate-200 dark:border-slate-700' : (isCorrect ? 'border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-rose-300 bg-rose-50/40 dark:bg-rose-950/20');
    return `<div class="p-4 rounded-2xl border ${border} text-sm space-y-2"><div class="font-bold">${idx + 1}. ${escapeHtml(cbtLang === 'hi' ? (q.hi || q.en) : (q.en || q.hi))}</div>${q.code ? `<pre class="p-2.5 rounded-lg bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto">${escapeHtml(q.code)}</pre>` : ''}<div class="text-xs flex flex-wrap gap-3"><span class="font-bold ${isCorrect ? 'text-emerald-600' : 'text-rose-600'}">Your Answer: ${isSkipped ? 'Skipped' : escapeHtml(q.opts[ans])}</span><span class="font-bold text-emerald-700 dark:text-emerald-400">Correct Answer: ${escapeHtml(q.opts[q.ans])}</span></div><div class="text-xs p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200">💡 ${escapeHtml(q.exp)}</div></div>`;
  }).join('') : `<div class="text-center py-6 text-sm text-slate-500">No questions in this filter.</div>`;
}

function copyWrongQuestions() {
  const blocks = [];
  cbtList.forEach((q, idx) => {
    const ans = cbtAnswers[idx];
    if (ans !== null && ans !== q.ans) blocks.push(`Q${idx + 1}: ${q.hi || q.en}\nWrong: ${q.opts[ans]} | Correct: ${q.opts[q.ans]}\nExp: ${q.exp}`);
  });
  if (!blocks.length) { showToast('No wrong answers to copy!'); return; }
  const text = `Aadi Computer Lab — Wrong Questions (${blocks.length}):\n\n` + blocks.join('\n\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showToast(`✅ ${blocks.length} wrong questions copied!`))
      .catch(() => fallbackCopy(text, blocks.length));
  } else {
    fallbackCopy(text, blocks.length);
  }
}

function fallbackCopy(text, count) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(`✅ ${count} wrong questions copied!`);
}

function restartCurrentCBT() { launchCBT(cbtList, cbtTitle, Math.round(cbtDurationSec / 60)); }
function closeCBTExam() {
  clearInterval(cbtTimerId); document.body.style.overflow = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  closeModal('cbtModal');
}

function openCertificateModal() {
  const prof = getProfile();
  document.getElementById('certStudentName').textContent = prof ? prof.name : 'Valued Student';
  document.getElementById('certDetails').textContent = `has successfully completed "${cbtTitle}" with ${document.getElementById('resPct').textContent} accuracy on Aadi Computer Lab CBT Exam Portal.`;
  document.getElementById('certDate').textContent = new Date().toLocaleDateString('en-IN');
  openModal('certModal');
}

// ==================== NOTES LIBRARY (VIEW-ONLY) & CHECKOUT ====================
function renderNotes() {
  const tF = document.getElementById('noteTypeFilter').value;
  const lF = document.getElementById('noteLangFilter').value;
  const cF = document.getElementById('noteCourseFilter').value;
  const unlocked = getProfile()?.unlockedNotes || [];

  const filtered = NOTES.filter(n =>
    (tF === 'all' || (tF === 'free' ? n.price === 0 : n.price > 0)) &&
    (lF === 'all' || n.lang === lF) &&
    (cF === 'all' || n.course === cF)
  );

  document.getElementById('notesGrid').innerHTML = filtered.length ? filtered.map(n => {
    const isFree = n.price === 0, isUnl = isFree || unlocked.includes(n.id);
    return `
      <div class="card-lift rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4">
        <div>
          <div class="flex flex-wrap gap-1.5 mb-2.5">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${isFree ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}">${isFree ? 'FREE • VIEW ONLY' : '₹' + n.price}</span>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">${escapeHtml(n.lang)}</span>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800">${escapeHtml(n.course)}</span>
          </div>
          <h3 class="font-extrabold text-base leading-snug">${escapeHtml(n.title)}</h3>
        </div>
        <button type="button" onclick="openNote('${escapeJsSingle(n.id)}')" class="w-full py-2.5 rounded-xl text-xs font-bold transition ${isUnl ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-amber-500 hover:bg-amber-600 text-white'}">
          ${isUnl ? '👁 View Notes (Protected)' : `🔒 Unlock for ₹${n.price}`}
        </button>
      </div>
    `;
  }).join('') : `<div class="col-span-full text-center py-8 text-sm text-slate-500">No notes match your selected filters.</div>`;
}

function openNote(noteId) {
  const note = NOTES.find(n => n.id === noteId);
  if (!note) return;
  const prof = getProfile();
  const isUnl = note.price === 0 || (prof?.unlockedNotes || []).includes(noteId);

  if (isUnl) {
    currentNote = note;
    document.getElementById('readerTitle').textContent = note.title;
    document.getElementById('readerBody').textContent = note.content;
    updateReaderWatermark();
    openModal('noteReaderModal');
  } else {
    if (!prof) { showToast('Please create your Student Profile first to unlock Paid Notes!'); openSideDrawer(); return; }
    pendingNoteId = noteId;
    document.getElementById('chkNoteTitle').textContent = note.title;
    document.getElementById('chkNotePrice').textContent = `₹${note.price}`;
    document.getElementById('chkWhatsAppLink').href = `https://wa.me/919888993597?text=${encodeURIComponent('Hello Aadi Computer Lab! I want to unlock: ' + note.title + ' (₹' + note.price + ')')}`;
    openModal('checkoutModal');
  }
}

function completeDemoPayment() {
  const prof = getProfile();
  if (!prof || !pendingNoteId) return;
  prof.unlockedNotes = prof.unlockedNotes || [];
  if (!prof.unlockedNotes.includes(pendingNoteId)) prof.unlockedNotes.push(pendingNoteId);
  saveProfile(prof);
  const id = pendingNoteId;
  closeModal('checkoutModal'); renderNotes(); renderHubContent(); renderProfileUI();
  showToast('🎉 Payment Successful! Note Unlocked.');
  openNote(id);
}

// Download Strictly Disabled
function downloadCurrentNote() {
  showToast('🚫 Download strictly disabled! Notes sirf View-Only hain.');
}

// ==================== GLOBAL SEARCH ====================
function handleGlobalSearch(q) {
  const resBox = document.getElementById('globalSearchResults'), clrBtn = document.getElementById('clearSearchBtn');
  const query = q.trim().toLowerCase();
  if (!query) { resBox.classList.add('hidden'); clrBtn.classList.add('hidden'); return; }
  clrBtn.classList.remove('hidden');
  searchHits = [];
  COURSES.forEach(c => {
    if (c.title.toLowerCase().includes(query) || c.id.toLowerCase().includes(query)) {
      searchHits.push({ tag: 'Course', title: c.title, type: 'course', courseId: c.id });
    }
    c.chapters.forEach((ch, idx) => {
      if (ch.toLowerCase().includes(query)) {
        searchHits.push({ tag: `${c.id} Ch ${idx + 1}`, title: ch, type: 'chapter', courseId: c.id });
      }
    });
  });
  TEST_SETS.forEach(t => {
    if (t.title.toLowerCase().includes(query)) {
      searchHits.push({ tag: 'Test Set', title: t.title, type: 'test', setId: t.id });
    }
  });
  NOTES.forEach(n => {
    if (n.title.toLowerCase().includes(query)) {
      searchHits.push({ tag: 'Note', title: n.title, type: 'note', noteId: n.id });
    }
  });

  const topHits = searchHits.slice(0, 8);
  resBox.innerHTML = topHits.length
    ? topHits.map((h, i) => `
        <button type="button" onclick="runSearchHit(${i})" class="w-full px-4 py-3 hover:bg-indigo-50 dark:hover:bg-slate-800 flex items-center justify-between text-xs sm:text-sm font-semibold">
          <span>${escapeHtml(h.title)}</span>
          <span class="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">${escapeHtml(h.tag)}</span>
        </button>
      `).join('')
    : `<div class="p-4 text-xs text-slate-500">No results found for "${escapeHtml(q)}"</div>`;
  resBox.classList.remove('hidden');
}

function runSearchHit(idx) {
  const h = searchHits[idx];
  if (!h) return;
  if (h.type === 'course') { selectCourse(h.courseId, true); }
  else if (h.type === 'chapter') { selectCourse(h.courseId, true); switchCourseTab('mcq'); }
  else if (h.type === 'test') { startTestSet(h.setId); }
  else if (h.type === 'note') { openNote(h.noteId); }
  clearGlobalSearch();
}

function clearGlobalSearch() {
  document.getElementById('globalSearchInput').value = '';
  document.getElementById('globalSearchResults').classList.add('hidden');
  document.getElementById('clearSearchBtn').classList.add('hidden');
}

// ==================== DRAWER, PROFILE, NOTICES, ADMIN & POLICIES ====================
function openSideDrawer() { document.getElementById('drawerBackdrop').classList.remove('hidden'); document.getElementById('sideDrawer').classList.add('open'); }
function closeSideDrawer() { document.getElementById('drawerBackdrop').classList.add('hidden'); document.getElementById('sideDrawer').classList.remove('open'); }
function switchAuthTab(tab) {
  document.getElementById('signupForm').classList.toggle('hidden', tab !== 'signup');
  document.getElementById('loginForm').classList.toggle('hidden', tab !== 'login');
  document.getElementById('authTabSignup').className = tab === 'signup' ? 'flex-1 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white' : 'flex-1 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
  document.getElementById('authTabLogin').className = tab === 'login' ? 'flex-1 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white' : 'flex-1 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
}
function togglePassVisibility(id, btn) { const inp = document.getElementById(id); inp.type = inp.type === 'password' ? 'text' : 'password'; btn.textContent = inp.type === 'password' ? 'Show' : 'Hide'; }
function handleSignup(e) {
  e.preventDefault();
  saveProfile({ name: document.getElementById('suName').value.trim(), email: document.getElementById('suEmail').value.trim(), mobile: document.getElementById('suMobile').value.trim(), pass: document.getElementById('suPass').value, tests: 0, unlockedNotes: [] });
  renderProfileUI(); renderNotes(); renderHubContent(); showToast('🎉 Student Profile Created!');
}
function handleLogin(e) {
  e.preventDefault();
  const prof = getProfile();
  if (prof && prof.email === document.getElementById('liEmail').value.trim() && prof.pass === document.getElementById('liPass').value) { renderProfileUI(); showToast('✅ Login Successful!'); }
  else showToast('Invalid Gmail or Password. Create Profile if new.');
}
function renderProfileUI() {
  const prof = getProfile();
  document.getElementById('drawerAuthSection').classList.toggle('hidden', !!prof);
  document.getElementById('drawerProfileSection').classList.toggle('hidden', !prof);
  document.getElementById('navProfileLabel').textContent = prof ? prof.name.split(' ')[0] : 'Menu / Profile';
  if (prof) {
    document.getElementById('profAvatar').textContent = prof.name.charAt(0).toUpperCase();
    document.getElementById('profName').textContent = prof.name;
    document.getElementById('profEmail').textContent = prof.email;
    document.getElementById('profMobile').textContent = '+91 ' + prof.mobile;
    document.getElementById('profTests').textContent = prof.tests || 0;
    document.getElementById('profUnlocked').textContent = (prof.unlockedNotes || []).length;
    document.getElementById('edName').value = prof.name;
    document.getElementById('edMobile').value = prof.mobile;
  }
}
function handleEditProfile(e) {
  e.preventDefault();
  const prof = getProfile(); if (!prof) return;
  prof.name = document.getElementById('edName').value.trim();
  prof.mobile = document.getElementById('edMobile').value.trim();
  saveProfile(prof); document.getElementById('editProfForm').classList.add('hidden');
  renderProfileUI(); showToast('Profile Updated!');
}
function handleLogout() { localStorage.removeItem('aadi_student_profile'); renderProfileUI(); renderNotes(); renderHubContent(); showToast('Logged out successfully.'); }

function renderNotices() {
  document.getElementById('noticeBoardList').innerHTML = NOTICES.map(n => `<div class="card-lift p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3 shadow-sm"><span class="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase shrink-0">${escapeHtml(n.date)}</span><p class="text-sm font-semibold">${escapeHtml(n.text)}</p></div>`).join('');
  const tickerText = NOTICES.map(n => `<span>📢 ${escapeHtml(n.text)}</span>`).join('');
  document.getElementById('noticeTickerTrack').innerHTML = tickerText + tickerText;
}
function renderLeaderboard() {
  document.getElementById('leaderboardList').innerHTML = LEADERBOARD.map((l, idx) => `<div class="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70"><div class="flex items-center gap-3"><span class="w-7 h-7 rounded-full ${idx === 0 ? 'bg-amber-400 text-slate-950' : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'} font-black text-xs flex items-center justify-center">${idx + 1}</span><div><div class="font-bold text-sm">${escapeHtml(l.name)}</div><div class="text-[11px] text-slate-500">${escapeHtml(l.course)}</div></div></div><span class="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">${escapeHtml(l.score)}</span></div>`).join('');
}
function openAdminPinModal() { document.getElementById('adminPinInput').value = ''; openModal('adminPinModal'); }
function verifyAdminPin() { if (document.getElementById('adminPinInput').value === '1234') { closeModal('adminPinModal'); openModal('adminModal'); } else showToast('Wrong Admin PIN! Default demo PIN is 1234.'); }
function adminAddNotice(e) { e.preventDefault(); NOTICES.unshift({ date: 'Live', text: document.getElementById('admNoticeText').value.trim() }); localStorage.setItem('aadi_notices_v2', JSON.stringify(NOTICES)); document.getElementById('admNoticeText').value = ''; renderNotices(); showToast('Live Notice Published!'); }
function adminUploadLogo(e) { const file = e.target.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = (ev) => { localStorage.setItem('aadi_custom_logo', ev.target.result); initBrandLogos(); showToast('Brand Logo Updated!'); }; reader.readAsDataURL(file); }
function resetBrandLogo() { localStorage.removeItem('aadi_custom_logo'); initBrandLogos(); showToast('Default Logo Restored.'); }
function adminAddNote(e) {
  e.preventDefault();
  NOTES.unshift({ id: 'n_' + Date.now(), course: document.getElementById('admNoteCourse').value, lang: document.getElementById('admNoteLang').value, price: Number(document.getElementById('admNotePrice').value) || 0, title: document.getElementById('admNoteTitle').value.trim(), content: document.getElementById('admNoteContent').value.trim() });
  localStorage.setItem('aadi_notes_v2', JSON.stringify(NOTES)); e.target.reset(); renderNotes(); renderHubContent(); showToast('New Study Note Added!');
}
function handleContactSubmit(e) { e.preventDefault(); e.target.reset(); showToast('✅ Message sent to Aadi Computer Lab!'); }
function openPolicy(type) {
  const map = {
    privacy: ['Privacy Policy', 'Aadi Computer Lab respects your privacy. Student details (Name, Gmail, Mobile) are used only for learning progress and support.'],
    refund: ['Refund Policy', 'Digital PDF notes are non-refundable once unlocked. For any payment issue, email aadicomputerlab@gmail.com or WhatsApp +91 98889 93597.'],
    terms: ['Terms & Conditions', 'All MCQs and Study Notes are property of Aadi Computer Lab (Menhdawal, Sant Kabir Nagar). Unauthorized redistribution is prohibited.']
  };
  document.getElementById('policyTitle').textContent = map[type][0];
  document.getElementById('policyBody').textContent = map[type][1];
  openModal('policyModal');
}

// ==================== PDF NOTES QUICK COURSE PICKER ====================
function openPdfNotesPicker() {
  showToast('📄 PDF Notes — Coming Soon! Bahut jald upload honge.');
}

function goToNotesSection(courseId) {
  const sel = document.getElementById('noteCourseFilter');
  if (sel) { sel.value = courseId; renderNotes(); }
  if (courseId !== 'all') { selectCourse(courseId, false); switchCourseTab('notes'); }
  const notesSec = document.getElementById('notes');
  if (notesSec) notesSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ==================== STRICT VIEW-ONLY PROTECTION EVENTS ====================
document.addEventListener('keydown', (e) => {
  const reader = document.getElementById('noteReaderModal');
  if (!reader || reader.classList.contains('hidden')) return;

  const k = (e.key || '').toLowerCase();
  if (
    e.key === 'PrintScreen' ||
    e.key === 'F12' ||
    (e.ctrlKey && ['s', 'p', 'c', 'u', 'a', 'x'].includes(k)) ||
    (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 's'].includes(k))
  ) {
    e.preventDefault();
    if (navigator.clipboard) navigator.clipboard.writeText('').catch(() => {});
    showToast('🚫 Strict View-Only: Download, Copy, Print & Inspect blocked!');
  }
});

// Blur when window loses focus (Snipping Tool / Alt+Tab)
window.addEventListener('blur', () => {
  const reader = document.getElementById('noteReaderModal');
  const body = document.getElementById('readerBody');
  if (reader && !reader.classList.contains('hidden') && body) {
    body.style.filter = 'blur(12px)';
  }
});
window.addEventListener('focus', () => {
  const body = document.getElementById('readerBody');
  if (body) body.style.filter = 'none';
});

// ==================== SCROLL REVEAL & BOOT ====================
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
    }, { threshold: 0.05 });
    els.forEach(el => obs.observe(el));
  } else {
    els.forEach(el => el.classList.add('visible'));
  }
  setTimeout(() => els.forEach(el => el.classList.add('visible')), 900);
}

window.addEventListener('DOMContentLoaded', () => {
  initBrandLogos();
  renderCourses();
  selectCourse('M1-R5.1', false);
  renderTestSeries();
  renderNotes();
  renderNotices();
  renderLeaderboard();
  renderProfileUI();
  initScrollReveal();
});

// ==================== GLOBAL SOURCE CODE & DEVTOOLS PROTECTION ====================
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  showToast('🚫 Right-Click disabled on Aadi Computer Lab!');
});

document.addEventListener('keydown', (e) => {
  const k = (e.key || '').toLowerCase();
  if (
    e.key === 'F12' ||
    (e.ctrlKey && ['u', 's'].includes(k)) ||
    (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k))
  ) {
    e.preventDefault();
    e.stopPropagation();
    showToast('🔒 Source Code & Inspect disabled!');
    return false;
  }
});

document.addEventListener('dragstart', (e) => {
  e.preventDefault();
});

document.addEventListener('DOMContentLoaded', () => {
  document.body.style.userSelect = 'none';
  document.body.style.webkitUserSelect = 'none';
});
// ==================== DEFAULT M1-R5.1 TEST SERIES ====================
function renderTestSeries(courseFilter = 'M1-R5.1') {
  const list = TEST_SETS.filter(t => t.course === courseFilter);
  const grid = document.getElementById('testSeriesGrid');
  if (!grid) return;

  grid.innerHTML = list.length ? list.map(t => {
    const cnt = t.questions ? t.questions.length : CORE_MCQS.filter(m => m.course === t.courseFilter).length;
    return `
      <div class="card-lift rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-extrabold">${escapeHtml(t.badge)}</span>
            <span class="text-xs font-bold text-slate-500">${cnt} Qs • ${t.duration}m</span>
          </div>
          <h3 class="font-extrabold text-base leading-snug">${escapeHtml(t.title)}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1.5">${escapeHtml(t.desc)}</p>
        </div>
        <button type="button" onclick="startTestSet('${t.id}')" class="btn-glow w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">Start Bilingual CBT Test →</button>
      </div>
    `;
  }).join('') : `<div class="col-span-full text-center py-8 text-sm text-slate-500">Is category (${escapeHtml(courseFilter)}) ke sets jald hi aayenge!</div>`;
}

function filterTestSeries(cat, btn) {
  document.querySelectorAll('.ts-filter-btn').forEach(b => {
    b.className = 'ts-filter-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
  });
  if (btn) {
    btn.className = 'ts-filter-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white';
  }
  renderTestSeries(cat);
}

// Website open hote hi sirf M1-R5.1 show karne ke liye
window.addEventListener('DOMContentLoaded', () => {
  const firstM1Btn = document.querySelector(".ts-filter-btn[onclick*=\"'M1-R5.1'\"]");
  filterTestSeries('M1-R5.1', firstM1Btn);
});
// ==================== HIDE / SHOW QUESTION PALETTE (1-50) ====================
function toggleCBTPalette() {
  const palette = document.getElementById('cbtPalette');
  const btn = document.getElementById('togglePaletteBtn');
  if (!palette || !btn) return;

  const isHidden = palette.classList.toggle('hidden');
  btn.textContent = isHidden ? '👁 Show Numbers' : '🙈 Hide Numbers';
}
// ==================== FULL PALETTE WINDOW HIDE / SHOW ====================
function toggleCBTPalette() {
  const panel = document.getElementById('cbtPalettePanel');
  const qPanel = document.getElementById('cbtQuestionPanel');
  const btn = document.getElementById('togglePaletteBtn');
  if (!panel) return;

  const isHidden = panel.classList.contains('hidden');
  if (isHidden) {
    panel.classList.remove('hidden');
    panel.classList.add('flex');
    if (window.innerWidth >= 1024 && qPanel) {
      qPanel.classList.remove('lg:col-span-12');
      qPanel.classList.add('lg:col-span-9');
    }
    if (btn) btn.textContent = '🙈 Hide Palette';
  } else {
    panel.classList.add('hidden');
    panel.classList.remove('flex');
    if (window.innerWidth >= 1024 && qPanel) {
      qPanel.classList.remove('lg:col-span-9');
      qPanel.classList.add('lg:col-span-12');
    }
    if (btn) btn.textContent = '👁 Show Palette';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const panel = document.getElementById('cbtPalettePanel');
  const qPanel = document.getElementById('cbtQuestionPanel');
  const btn = document.getElementById('togglePaletteBtn');
  if (!panel) return;

  if (window.innerWidth < 1024) {
    panel.classList.add('hidden');
    panel.classList.remove('flex');
    if (qPanel) {
      qPanel.classList.remove('lg:col-span-9');
      qPanel.classList.add('lg:col-span-12');
    }
    if (btn) btn.textContent = '👁 Show Palette';
  } else {
    panel.classList.remove('hidden');
    panel.classList.add('flex');
    if (qPanel) {
      qPanel.classList.remove('lg:col-span-12');
      qPanel.classList.add('lg:col-span-9');
    }
    if (btn) btn.textContent = '🙈 Hide Palette';
  }
});