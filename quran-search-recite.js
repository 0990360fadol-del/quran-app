(() => {
    const RECITER_FOLDERS = {
        'ar.alafasy': 'Alafasy_128kbps',
        'ar.abdulbasitmurattal': 'Abdul_Basit_Murattal_192kbps',
        'ar.mahermuaiqly': 'Maher_AlMuaiqly_128kbps'
    };

    const DEV_CONTACTS = {
        name: 'أبو أشرقت',
        version: 'v15',
        facebook: 'https://www.facebook.com/profile.php?id=61598351990815',
        whatsapp: 'https://wa.me/249902811232',
        telegram: 'https://t.me/fadol0990'
    };

    const HISTORY_KEY = 'qsr_history_v1';
    const SAVED_KEY = 'qsr_saved_v1';
    const FONT_KEY = 'qsr_result_font_rem';

    const state = {
        results: [],
        filtered: [],
        saved: JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'),
        history: JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'),
        resultFontRem: Number(localStorage.getItem(FONT_KEY) || 1.35),
        viewMode: 'search',
        queueIndex: -1,
        repeatLeft: 1,
        isPlayingAll: false,
        audio: null
    };

    function normalizeArabic(text) {
        return (text || '')
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
            .replace(/[إأآا]/g, 'ا')
            .replace(/ى/g, 'ي')
            .replace(/ة/g, 'ه')
            .trim();
    }

    function escapeRegex(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    function highlightQuery(text, query) {
        const cleanQ = normalizeArabic(query);
        if (!cleanQ) return text;
        const words = cleanQ.split(/\s+/).filter(Boolean).map(escapeRegex);
        if (!words.length) return text;
        return text.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark class="qsr-hit">$1</mark>');
    }

    function pad3(n) { return String(n).padStart(3, '0'); }

    function getAyahAudioUrl(surahNum, ayahNum) {
        const reciterKey = document.getElementById('reciter-select')?.value || 'ar.alafasy';
        const folder = RECITER_FOLDERS[reciterKey] || 'Alafasy_128kbps';
        return `https://everyayah.com/data/${folder}/${pad3(surahNum)}${pad3(ayahNum)}.mp3`;
    }

    function applyResultFont() {
        document.documentElement.style.setProperty('--qsr-font-size', `${state.resultFontRem}rem`);
        const lbl = document.getElementById('qsr-font-val');
        if (lbl) lbl.innerText = `${state.resultFontRem.toFixed(2)}rem`;
    }

    function saveHistory(query) {
        state.history = [query, ...state.history.filter(q => q !== query)].slice(0, 6);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
        renderHistory();
    }

    function renderHistory() {
        const box = document.getElementById('qsr-history');
        if (!box) return;
        box.innerHTML = state.history.map(q =>
            `<button type="button" class="qsr-chip" onclick="window.QSR.searchTerm('${q.replace(/'/g, "\\'")}')">${q}</button>`
        ).join('');
    }

    function isSaved(item) {
        return state.saved.some(s => s.surahNumber === item.surahNumber && s.numberInSurah === item.numberInSurah);
    }

    function toggleSave(idx) {
        const list = state.viewMode === 'saved' ? state.saved : state.filtered;
        const item = list[idx];
        if (!item) return;
        if (isSaved(item)) {
            state.saved = state.saved.filter(s => !(s.surahNumber === item.surahNumber && s.numberInSurah === item.numberInSurah));
            if (typeof showToast === 'function') showToast('تمت الإزالة من المحفوظات');
        } else {
            state.saved.unshift(item);
            if (typeof showToast === 'function') showToast('تم حفظ الآية');
        }
        localStorage.setItem(SAVED_KEY, JSON.stringify(state.saved));
        if (state.viewMode === 'saved') { state.filtered = [...state.saved]; renderResults(''); }
        else renderResults(document.getElementById('qsr-input')?.value || '');
    }

    function ensureAudio() {
        if (!state.audio) {
            state.audio = new Audio();
            state.audio.preload = 'none';
            state.audio.addEventListener('ended', () => {
                if (state.repeatLeft > 1) {
                    state.repeatLeft -= 1; state.audio.currentTime = 0; state.audio.play().catch(() => {}); return;
                }
                if (state.isPlayingAll && state.queueIndex + 1 < state.filtered.length) playResultAt(state.queueIndex + 1, true);
                else stopSearchRecitation();
            });
            state.audio.addEventListener('error', () => {
                if (typeof showToast === 'function') showToast('تعذر تشغيل ترتيل هذه الآية');
                if (state.isPlayingAll && state.queueIndex + 1 < state.filtered.length) playResultAt(state.queueIndex + 1, true);
                else stopSearchRecitation();
            });
        }
        return state.audio;
    }

    function stopSearchRecitation() {
        state.isPlayingAll = false; state.queueIndex = -1; state.repeatLeft = 1;
        if (state.audio) { state.audio.pause(); state.audio.currentTime = 0; }
        document.querySelectorAll('.qsr-item').forEach(el => el.classList.remove('playing'));
        const playAllBtn = document.getElementById('qsr-play-all');
        if (playAllBtn) playAllBtn.innerText = 'ترتيل بالتتابع';
    }

    function playResultAt(idx, continueQueue = false) {
        const item = state.filtered[idx];
        if (!item) return;
        state.queueIndex = idx;
        state.repeatLeft = Number(document.getElementById('qsr-repeat')?.value || 1);
        state.isPlayingAll = continueQueue;
        document.querySelectorAll('.qsr-item').forEach((el, i) => el.classList.toggle('playing', i === idx));
        const audio = ensureAudio();
        audio.src = getAyahAudioUrl(item.surahNumber, item.numberInSurah);
        audio.play().catch(() => {});
        const playAllBtn = document.getElementById('qsr-play-all');
        if (playAllBtn && continueQueue) playAllBtn.innerText = 'إيقاف';
    }

    function applyFilter() {
        if (state.viewMode === 'saved') { state.filtered = [...state.saved]; renderResults(''); return; }
        const typeFilter = document.getElementById('qsr-type-filter')?.value || 'all';
        const surahFilter = document.getElementById('qsr-surah-filter')?.value || 'all';
        const juzFilter = document.getElementById('qsr-juz-filter')?.value || 'all';
        const rawQuery = document.getElementById('qsr-input')?.value || '';
        state.filtered = state.results.filter(item =>
            (typeFilter === 'all' || item.revelationType === typeFilter) &&
            (surahFilter === 'all' || String(item.surahNumber) === surahFilter) &&
            (juzFilter === 'all' || String(item.juz) === juzFilter)
        );
        renderResults(rawQuery);
    }

    function renderResults(rawQuery) {
        const box = document.getElementById('qsr-results');
        const countEl = document.getElementById('qsr-count');
        if (!box) return;
        if (countEl) {
            countEl.innerText = state.viewMode === 'saved'
                ? `المحفوظات: ${state.filtered.length} آية`
                : `النتائج: ${state.filtered.length} آية`;
        }
        if (!state.filtered.length) {
            box.innerHTML = '<div class="muted" style="text-align:center; padding:12px;">لا توجد آيات للعرض.</div>';
            return;
        }
        box.innerHTML = state.filtered.map((item, idx) => `
            <div class="qsr-item" id="qsr-item-${idx}">
                <div class="qsr-item-head">
                    <span>${item.surahName} • آية ${item.numberInSurah} • جزء ${item.juz || '—'}</span>
                    <span>${item.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
                </div>
                <div class="qsr-ayah-text" style="font-size:var(--qsr-font-size,1.35rem);">${highlightQuery(item.text, rawQuery)}</div>
                <div class="qsr-actions">
                    <button type="button" class="qsr-mini" onclick="window.QSR.playAt(${idx})">ترتيل</button>
                    <button type="button" class="qsr-mini" onclick="window.QSR.copyAt(${idx})">نسخ</button>
                    <button type="button" class="qsr-mini" onclick="window.QSR.toggleSave(${idx})">${isSaved(item) ? 'محفوظة ✓' : 'حفظ'}</button>
                    <button type="button" class="qsr-mini" onclick="window.QSR.openInReader(${item.surahNumber})">السورة</button>
                </div>
            </div>
        `).join('');
    }

    async function runSearch(overrideTerm) {
        const input = document.getElementById('qsr-input');
        const query = (typeof overrideTerm === 'string' ? overrideTerm : input?.value || '').trim();
        if (input && typeof overrideTerm === 'string') input.value = query;
        if (query.length < 2) {
            if (typeof showToast === 'function') showToast('اكتب كلمتين أو أكثر للبحث');
            return;
        }
        state.viewMode = 'search';
        document.getElementById('qsr-tab-search')?.classList.add('active');
        document.getElementById('qsr-tab-saved')?.classList.remove('active');
        stopSearchRecitation();
        saveHistory(query);
        const countEl = document.getElementById('qsr-count');
        if (countEl) countEl.innerText = 'جاري البحث...';
        try {
            const data = await (await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(query)}/all/quran-uthmani`)).json();
            state.results = (data?.data?.matches || []).map(m => ({
                surahNumber: m.surah.number, surahName: m.surah.name, revelationType: m.surah.revelationType,
                numberInSurah: m.numberInSurah, juz: m.juz || '', text: m.text
            }));
            populateSurahFilter(state.results);
            applyFilter();
        } catch (_) { if (countEl) countEl.innerText = 'تعذر إتمام البحث حالياً'; }
    }

    function populateSurahFilter(list) {
        const sel = document.getElementById('qsr-surah-filter');
        if (!sel) return;
        const map = new Map();
        list.forEach(item => map.set(item.surahNumber, item.surahName));
        sel.innerHTML = [
            '<option value="all">كل السور</option>',
            ...[...map.entries()].map(([num, name]) => `<option value="${num}">${name}</option>`)
        ].join('');
    }

    function injectHeaderGearButton() {
        if (document.getElementById('qsr-header-gear')) return;
        const headerActions = document.querySelector('header > div:last-child');
        if (!headerActions) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'qsr-header-gear';
        btn.className = 'qsr-header-gear';
        btn.innerHTML = `
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>الإعدادات</span>
        `;
        btn.addEventListener('click', openModal);
        headerActions.prepend(btn);
    }

    function injectSettingsModal() {
        if (document.getElementById('qsr-modal-backdrop')) return;
        const backdrop = document.createElement('div');
        backdrop.id = 'qsr-modal-backdrop';
        backdrop.className = 'qsr-modal-backdrop';
        backdrop.innerHTML = `
            <div class="qsr-modal" role="dialog" aria-modal="true" aria-labelledby="qsr-modal-title">
                <div class="qsr-hero">
                    <div>
                        <div class="qsr-hero-badge">إصدار ${DEV_CONTACTS.version} • هوية رسمية</div>
                        <div class="qsr-hero-title" id="qsr-modal-title">رفيق المسلم</div>
                        <div class="qsr-hero-sub">إعداد وتطوير: ${DEV_CONTACTS.name}</div>
                    </div>
                    <button type="button" class="qsr-close" id="qsr-close-modal">إغلاق</button>
                </div>

                <div class="qsr-modal-body">
                    <div class="qsr-section-card">
                        <div class="qsr-section-label">
                            <span>إعدادات القراءة والبحث</span>
                            <span class="muted" id="qsr-font-val">1.35rem</span>
                        </div>
                        <div class="qsr-actions">
                            <button type="button" class="qsr-mini" id="qsr-font-minus">تصغير الخط (A-)</button>
                            <button type="button" class="qsr-mini" id="qsr-font-plus">تكبير الخط (A+)</button>
                            <button type="button" class="qsr-mini" id="qsr-clear-history">مسح سجل البحث</button>
                            <button type="button" class="qsr-mini" id="qsr-clear-saved">مسح المحفوظات</button>
                        </div>
                    </div>

                    <div class="qsr-section-card">
                        <div class="qsr-section-label">
                            <span>قنوات التواصل المباشر مع المطور</span>
                        </div>
                        <div class="qsr-social-stack">
                            <a class="qsr-social-card fb" href="${DEV_CONTACTS.facebook}" target="_blank" rel="noopener noreferrer">
                                <span class="qsr-social-left">
                                    <span class="qsr-social-icon"><svg viewBox="0 0 24 24"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg></span>
                                    <span>
                                        <span class="qsr-social-name">صفحة فيسبوك الرسمية</span>
                                        <span class="qsr-social-desc">متابعة التحديثات والإعلانات</span>
                                    </span>
                                </span>
                                <span class="qsr-social-arrow">←</span>
                            </a>

                            <a class="qsr-social-card wa" href="${DEV_CONTACTS.whatsapp}" target="_blank" rel="noopener noreferrer">
                                <span class="qsr-social-left">
                                    <span class="qsr-social-icon"><svg viewBox="0 0 24 24"><path d="M20.52 3.48A11.82 11.82 0 0 0 12.07 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.77 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.46-8.44zM12.08 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.85 9.85 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.89-9.9 9.89z"/></svg></span>
                                    <span>
                                        <span class="qsr-social-name">واتساب المباشر</span>
                                        <span class="qsr-social-desc">+249902811232</span>
                                    </span>
                                </span>
                                <span class="qsr-social-arrow">←</span>
                            </a>

                            <a class="qsr-social-card tg" href="${DEV_CONTACTS.telegram}" target="_blank" rel="noopener noreferrer">
                                <span class="qsr-social-left">
                                    <span class="qsr-social-icon"><svg viewBox="0 0 24 24"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l16.01-6.16c.73-.3 1.4.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg></span>
                                    <span>
                                        <span class="qsr-social-name">تلجرام المطور</span>
                                        <span class="qsr-social-desc">@fadol0990 • مراسلة سريعة</span>
                                    </span>
                                </span>
                                <span class="qsr-social-arrow">←</span>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
        document.getElementById('qsr-close-modal').addEventListener('click', closeModal);
        document.getElementById('qsr-font-minus').addEventListener('click', () => {
            state.resultFontRem = Math.max(1.05, Number((state.resultFontRem - 0.1).toFixed(2)));
            localStorage.setItem(FONT_KEY, String(state.resultFontRem));
            applyResultFont();
        });
        document.getElementById('qsr-font-plus').addEventListener('click', () => {
            state.resultFontRem = Math.min(2.3, Number((state.resultFontRem + 0.1).toFixed(2)));
            localStorage.setItem(FONT_KEY, String(state.resultFontRem));
            applyResultFont();
        });
        document.getElementById('qsr-clear-history').addEventListener('click', () => {
            state.history = []; localStorage.removeItem(HISTORY_KEY); renderHistory();
            if (typeof showToast === 'function') showToast('تم مسح سجل البحث');
        });
        document.getElementById('qsr-clear-saved').addEventListener('click', () => {
            state.saved = []; localStorage.removeItem(SAVED_KEY);
            if (state.viewMode === 'saved') { state.filtered = []; renderResults(''); }
            if (typeof showToast === 'function') showToast('تم مسح المحفوظات');
        });
    }

    function openModal() { injectSettingsModal(); applyResultFont(); document.getElementById('qsr-modal-backdrop')?.classList.add('open'); }
    function closeModal() { document.getElementById('qsr-modal-backdrop')?.classList.remove('open'); }

    function injectSearchPanel() {
        injectHeaderGearButton();
        injectSettingsModal();
        applyResultFont();

        const indexEl = document.getElementById('surah-index');
        if (!indexEl || document.getElementById('qsr-panel')) return;
        const juzOptions = [
            '<option value="all">كل الأجزاء</option>',
            ...Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">الجزء ${i + 1}</option>`)
        ];

        const panel = document.createElement('div');
        panel.id = 'qsr-panel';
        panel.className = 'qsr-panel';
        panel.innerHTML = `
            <div class="qsr-row">
                <input type="text" id="qsr-input" class="qsr-input" placeholder="ابحث عن كلمة أو عبارة في القرآن...">
                <button type="button" class="qsr-btn" id="qsr-search-btn">بحث</button>
                <button type="button" class="qsr-chip active" id="qsr-tab-search">النتائج</button>
                <button type="button" class="qsr-chip" id="qsr-tab-saved">المحفوظات</button>
            </div>
            <div class="qsr-history" id="qsr-history"></div>
            <div class="qsr-row">
                <select id="qsr-type-filter" class="qsr-select"><option value="all">مكية ومدنية</option><option value="Meccan">مكية</option><option value="Medinan">مدنية</option></select>
                <select id="qsr-surah-filter" class="qsr-select"><option value="all">كل السور</option></select>
                <select id="qsr-juz-filter" class="qsr-select">${juzOptions.join('')}</select>
                <select id="qsr-repeat" class="qsr-select"><option value="1">تكرار 1×</option><option value="2">تكرار 2×</option><option value="3">تكرار 3×</option></select>
                <button type="button" class="qsr-btn secondary" id="qsr-play-all">ترتيل بالتتابع</button>
            </div>
            <div class="qsr-meta">
                <span id="qsr-count">ابحث لبدء الفلترة والترتيل</span>
                <span class="muted">رفيق المسلم • أبو أشرقت</span>
            </div>
            <div class="qsr-results" id="qsr-results"></div>
        `;
        indexEl.prepend(panel);
        renderHistory();

        document.getElementById('qsr-search-btn').addEventListener('click', () => runSearch());
        document.getElementById('qsr-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });
        ['qsr-type-filter', 'qsr-surah-filter', 'qsr-juz-filter'].forEach(id => document.getElementById(id).addEventListener('change', applyFilter));
        document.getElementById('qsr-tab-search').addEventListener('click', () => {
            state.viewMode = 'search';
            document.getElementById('qsr-tab-search').classList.add('active');
            document.getElementById('qsr-tab-saved').classList.remove('active');
            applyFilter();
        });
        document.getElementById('qsr-tab-saved').addEventListener('click', () => {
            state.viewMode = 'saved';
            document.getElementById('qsr-tab-saved').classList.add('active');
            document.getElementById('qsr-tab-search').classList.remove('active');
            stopSearchRecitation();
            state.filtered = [...state.saved];
            renderResults('');
        });
        document.getElementById('qsr-play-all').addEventListener('click', () => {
            if (state.isPlayingAll) stopSearchRecitation();
            else if (state.filtered.length) playResultAt(0, true);
            else if (typeof showToast === 'function') showToast('لا توجد آيات للترتيل');
        });
    }

    window.QSR = {
        searchTerm: (t) => runSearch(t),
        playAt: (idx) => playResultAt(idx, false),
        toggleSave,
        openSettings: openModal,
        copyAt: async (idx) => {
            const item = state.filtered[idx];
            if (!item) return;
            const txt = `﴿${item.text}﴾ — ${item.surahName} (${item.numberInSurah}) | رفيق المسلم - أبو أشرقت`;
            if (navigator.clipboard) { try { await navigator.clipboard.writeText(txt); } catch (_) {} }
            if (typeof showToast === 'function') showToast('تم نسخ الآية');
        },
        openInReader: (surahNum) => { stopSearchRecitation(); if (typeof openSurah === 'function') openSurah(surahNum); }
    };

    window.addEventListener('DOMContentLoaded', injectSearchPanel);
})();
