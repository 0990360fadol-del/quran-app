(() => {
    const KHATMAH_KEY = 'rafiq_khatmah_v1';
    const TAFSIR_CACHE_PREFIX = 'rafiq_tafsir_v1_';

    const ICONS = {
        book: '<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
        check: '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>',
        undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
        reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
        share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4"/><path d="M15.4 6.5l-6.8 4"/></svg>',
        play: '<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
        pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
        up: '<svg viewBox="0 0 24 24"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>'
    };

    const DAILY_VERSES = [
        { text: 'إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ', ref: 'الإسراء: 9' },
        { text: 'وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا', ref: 'المزمل: 4' },
        { text: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ', ref: 'البقرة: 152' },
        { text: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', ref: 'الرعد: 28' }
    ];

    const TAFSIR_EDITIONS = [
        { id: 'ar.muyassar', label: 'التفسير الميسر' },
        { id: 'ar.jalalayn', label: 'تفسير الجلالين' },
        { id: 'ar.qurtubi', label: 'تفسير القرطبي' },
        { id: 'ar.baghawi', label: 'تفسير البغوي' }
    ];

    const state = {
        khatmah: loadKhatmah(),
        autoScrollTimer: null,
        autoScrollSpeed: Number(localStorage.getItem('kw_scroll_speed') || 28),
        serenity: false,
        currentEdition: localStorage.getItem('kw_tafsir_edition') || 'ar.muyassar',
        lastSurahNumber: null,
        khatmahOpen: false
    };

    function loadKhatmah() {
        try {
            const raw = localStorage.getItem(KHATMAH_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        return { days: 30, completedUnits: 0, totalUnits: 604, dailyPages: 20 };
    }

    function saveKhatmah() {
        state.khatmah.dailyPages = Math.max(1, Math.ceil(state.khatmah.totalUnits / Math.max(1, state.khatmah.days)));
        try { localStorage.setItem(KHATMAH_KEY, JSON.stringify(state.khatmah)); } catch (_) {}
    }

    function getDailyVerse() {
        const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_VERSES.length;
        return DAILY_VERSES[dayIndex];
    }

    function syncIndexIsolation() {
        const reader = document.getElementById('surah-reader');
        const quranTab = document.getElementById('tab-quran');
        const isReaderOpen = reader && !reader.classList.contains('hidden');
        const isQuranActive = quranTab && !quranTab.classList.contains('hidden');

        document.body.classList.toggle('kw-index-isolated', Boolean(isQuranActive && !isReaderOpen && !state.khatmahOpen));

        const dock = document.getElementById('kw-scroll-dock');
        if (dock) {
            dock.classList.toggle('visible', Boolean(isQuranActive && isReaderOpen));
        }
        if (!isReaderOpen) stopAutoScroll();
    }

    function renderKhatmahCard() {
        const quranTab = document.getElementById('tab-quran');
        if (!quranTab || document.getElementById('kw-khatmah-card')) return;

        const indexBar = document.createElement('div');
        indexBar.className = 'kw-index-bar';
        indexBar.id = 'kw-index-bar';
        indexBar.innerHTML = `
            <span class="muted">فهرس السور المستقل • رفيق المسلم</span>
            <button type="button" class="kw-btn ghost" id="kw-toggle-khatmah-bar">الختمة والورد</button>
        `;

        const verse = getDailyVerse();
        const card = document.createElement('div');
        card.id = 'kw-khatmah-card';
        card.className = 'kw-card';
        card.innerHTML = `
            <div class="kw-hero">
                <div class="kw-title-wrap">
                    <span class="kw-icon-badge">${ICONS.book}</span>
                    <div>
                        <div class="kw-title">مصحف الختمة والورد اليومي</div>
                        <div class="muted">متابعة الإنجاز اليومي • أبو أشرقت</div>
                    </div>
                </div>
                <span class="kw-badge" id="kw-pct-badge">0%</span>
            </div>
            <div class="kw-grid">
                <div class="kw-stat">
                    <div class="muted">المُنجز من الختمة</div>
                    <div class="kw-stat-val" id="kw-done-val">0 / 604 صفحة</div>
                </div>
                <div class="kw-stat">
                    <div class="muted">الورد اليومي المقترح</div>
                    <div class="kw-stat-val" id="kw-daily-val">20 صفحة</div>
                </div>
                <div class="kw-stat">
                    <div class="muted">خطة الختمة</div>
                    <select id="kw-plan-days" class="kw-select" style="width:100%; margin-top:4px;">
                        <option value="30">ختمة 30 يوماً</option>
                        <option value="60">ختمة 60 يوماً</option>
                        <option value="15">ختمة 15 يوماً</option>
                    </select>
                </div>
            </div>
            <div class="kw-progress"><div class="kw-progress-fill" id="kw-progress-fill"></div></div>
            <div class="kw-row">
                <button type="button" class="kw-btn" id="kw-complete-wird">${ICONS.check}<span>إتمام ورد اليوم</span></button>
                <button type="button" class="kw-btn ghost" id="kw-undo-wird">${ICONS.undo}<span>تراجع ورد</span></button>
                <button type="button" class="kw-btn ghost" id="kw-reset-khatmah">${ICONS.reset}<span>ختمة جديدة</span></button>
                <button type="button" class="kw-btn ghost" id="kw-share-verse">${ICONS.share}<span>مشاركة آية اليوم</span></button>
            </div>
            <div class="kw-daily-verse">
                <div class="kw-verse-text">﴿${verse.text}﴾</div>
                <div class="muted">سورة ${verse.ref} • رفيق المسلم (v15)</div>
            </div>
        `;

        quranTab.prepend(card);
        quranTab.prepend(indexBar);

        document.getElementById('kw-toggle-khatmah-bar').addEventListener('click', () => {
            state.khatmahOpen = !state.khatmahOpen;
            syncIndexIsolation();
        });

        const planSelect = document.getElementById('kw-plan-days');
        planSelect.value = String(state.khatmah.days || 30);
        planSelect.addEventListener('change', () => {
            state.khatmah.days = Number(planSelect.value) || 30;
            saveKhatmah();
            updateKhatmahUI();
        });

        document.getElementById('kw-complete-wird').addEventListener('click', () => {
            state.khatmah.completedUnits = Math.min(state.khatmah.totalUnits, state.khatmah.completedUnits + state.khatmah.dailyPages);
            saveKhatmah(); updateKhatmahUI();
            if (typeof showToast === 'function') showToast('تم تسجيل ورد اليوم بنجاح');
        });
        document.getElementById('kw-undo-wird').addEventListener('click', () => {
            state.khatmah.completedUnits = Math.max(0, state.khatmah.completedUnits - state.khatmah.dailyPages);
            saveKhatmah(); updateKhatmahUI();
            if (typeof showToast === 'function') showToast('تم التراجع عن آخر ورد');
        });
        document.getElementById('kw-reset-khatmah').addEventListener('click', () => {
            state.khatmah.completedUnits = 0;
            saveKhatmah(); updateKhatmahUI();
            if (typeof showToast === 'function') showToast('تم بدء ختمة جديدة');
        });
        document.getElementById('kw-share-verse').addEventListener('click', async () => {
            const msg = `﴿${verse.text}﴾ — ${verse.ref} | رفيق المسلم — أبو أشرقت`;
            if (navigator.share) { try { await navigator.share({ text: msg }); return; } catch (_) {} }
            if (navigator.clipboard) { try { await navigator.clipboard.writeText(msg); } catch (_) {} }
            if (typeof showToast === 'function') showToast('تم نسخ آية اليوم');
        });

        updateKhatmahUI();
    }

    function updateKhatmahUI() {
        const done = Math.min(state.khatmah.totalUnits, state.khatmah.completedUnits || 0);
        const total = state.khatmah.totalUnits || 604;
        const pct = Math.round((done / total) * 100);
        const daily = Math.max(1, Math.ceil(total / Math.max(1, state.khatmah.days || 30)));
        const badge = document.getElementById('kw-pct-badge');
        const doneVal = document.getElementById('kw-done-val');
        const dailyVal = document.getElementById('kw-daily-val');
        const fill = document.getElementById('kw-progress-fill');
        if (badge) badge.innerText = `${pct}%`;
        if (doneVal) doneVal.innerText = `${done} / ${total} صفحة`;
        if (dailyVal) dailyVal.innerText = `${daily} صفحة`;
        if (fill) fill.style.width = `${pct}%`;
    }

    function syncDockUI(playing) {
        const dockBtn = document.getElementById('kw-dock-toggle');
        const barBtn = document.getElementById('kw-autoscroll-btn');
        if (dockBtn) {
            dockBtn.classList.toggle('playing', playing);
            dockBtn.innerHTML = `${playing ? ICONS.pause : ICONS.play}<span>${playing ? 'إيقاف' : 'تحريك'}</span>`;
        }
        if (barBtn) {
            barBtn.classList.toggle('active', playing);
            barBtn.innerText = playing ? 'إيقاف التحريك' : 'تحريك النص تلقائي';
        }
    }

    function stopAutoScroll() {
        clearInterval(state.autoScrollTimer);
        state.autoScrollTimer = null;
        syncDockUI(false);
    }

    function toggleAutoScroll() {
        if (state.autoScrollTimer) { stopAutoScroll(); return; }
        syncDockUI(true);
        state.autoScrollTimer = setInterval(() => {
            const maxY = document.documentElement.scrollHeight - window.innerHeight;
            if (window.scrollY >= maxY - 2) { stopAutoScroll(); return; }
            window.scrollBy({ top: 1, behavior: 'auto' });
        }, state.autoScrollSpeed);
    }

    function injectFixedScrollDock() {
        if (document.getElementById('kw-scroll-dock')) return;
        const dock = document.createElement('div');
        dock.id = 'kw-scroll-dock';
        dock.className = 'kw-scroll-dock';
        dock.setAttribute('aria-label', 'التحكم الثابت في تحريك النص');
        dock.innerHTML = `
            <button type="button" class="kw-dock-btn" id="kw-dock-toggle">${ICONS.play}<span>تحريك</span></button>
            <select id="kw-dock-speed" class="kw-select" style="padding:5px 8px; font-size:0.76rem;">
                <option value="52">هادئ</option>
                <option value="28">متوسط</option>
                <option value="14">سريع</option>
            </select>
            <button type="button" class="kw-dock-btn" id="kw-dock-top" title="للأعلى">${ICONS.up}</button>
        `;
        document.body.appendChild(dock);

        const dockSpeed = document.getElementById('kw-dock-speed');
        dockSpeed.value = String(state.autoScrollSpeed);
        dockSpeed.addEventListener('change', () => {
            state.autoScrollSpeed = Number(dockSpeed.value) || 28;
            localStorage.setItem('kw_scroll_speed', String(state.autoScrollSpeed));
            const barSpeed = document.getElementById('kw-scroll-speed');
            if (barSpeed) barSpeed.value = String(state.autoScrollSpeed);
            if (state.autoScrollTimer) { stopAutoScroll(); toggleAutoScroll(); }
        });

        document.getElementById('kw-dock-toggle').addEventListener('click', toggleAutoScroll);
        document.getElementById('kw-dock-top').addEventListener('click', () => {
            stopAutoScroll();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    function setSerenityMode(enable) {
        state.serenity = Boolean(enable);
        document.body.classList.toggle('kw-serenity', state.serenity);
        const btn = document.getElementById('kw-serenity-btn');
        if (btn) btn.classList.toggle('active', state.serenity);
        let exitBtn = document.getElementById('kw-serenity-exit');
        if (state.serenity) {
            if (!exitBtn) {
                exitBtn = document.createElement('button');
                exitBtn.type = 'button'; exitBtn.id = 'kw-serenity-exit';
                exitBtn.className = 'kw-btn kw-serenity-exit';
                exitBtn.innerText = 'إنهاء وضع السكينة';
                exitBtn.addEventListener('click', () => setSerenityMode(false));
                document.body.appendChild(exitBtn);
            }
        } else if (exitBtn) exitBtn.remove();
    }

    function getCurrentSurahNumber() {
        const last = JSON.parse(localStorage.getItem('lastSurah') || 'null');
        return state.lastSurahNumber || (last && last.number) || 1;
    }

    async function loadTafsir(surahNum, edition) {
        const listEl = document.getElementById('kw-tafsir-list');
        if (!listEl) return;
        const cacheKey = `${TAFSIR_CACHE_PREFIX}${edition}_${surahNum}`;
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            try { renderTafsirAyahs(JSON.parse(cached)); if (!navigator.onLine) return; } catch (_) {}
        }
        listEl.innerHTML = '<div class="muted" style="text-align:center; padding:10px;">جاري تحميل التفسير...</div>';
        try {
            const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}/${edition}`);
            const data = await res.json();
            const ayahs = (data?.data?.ayahs || []).map(a => ({ num: a.numberInSurah, text: a.text }));
            localStorage.setItem(cacheKey, JSON.stringify(ayahs));
            renderTafsirAyahs(ayahs);
        } catch (_) {
            if (!cached) listEl.innerHTML = '<div class="muted" style="text-align:center; padding:10px;">تعذر جلب التفسير حالياً.</div>';
        }
    }

    function renderTafsirAyahs(ayahs) {
        const listEl = document.getElementById('kw-tafsir-list');
        if (!listEl) return;
        listEl.innerHTML = ayahs.length
            ? ayahs.map(a => `<div class="kw-tafsir-item"><span class="kw-tafsir-num">﴿${a.num}﴾</span><span>${a.text}</span></div>`).join('')
            : '<div class="muted" style="text-align:center; padding:10px;">لا توجد بيانات تفسير متاحة.</div>';
    }

    function injectReaderExtensions() {
        const reader = document.getElementById('surah-reader');
        if (!reader || document.getElementById('kw-reader-toolbar')) return;
        const editionOptions = TAFSIR_EDITIONS.map(e => `<option value="${e.id}">${e.label}</option>`).join('');
        const toolbar = document.createElement('div');
        toolbar.id = 'kw-reader-toolbar'; toolbar.className = 'kw-toolbar';
        toolbar.innerHTML = `
            <button type="button" class="kw-btn ghost" id="kw-autoscroll-btn">تحريك النص تلقائي</button>
            <select id="kw-scroll-speed" class="kw-select"><option value="52">سرعة هادئة</option><option value="28">سرعة متوسطة</option><option value="14">سرعة سريعة</option></select>
            <button type="button" class="kw-btn ghost" id="kw-serenity-btn">وضع السكينة</button>
            <button type="button" class="kw-btn ghost" id="kw-tafsir-toggle">مكتبة التفاسير</button>
        `;
        const tafsirBox = document.createElement('div');
        tafsirBox.id = 'kw-tafsir-box'; tafsirBox.className = 'kw-tafsir-box hidden';
        tafsirBox.innerHTML = `
            <div class="kw-tafsir-head"><strong style="color:var(--primary);">مكتبة التفاسير</strong><select id="kw-tafsir-edition" class="kw-select">${editionOptions}</select></div>
            <div class="kw-tafsir-list" id="kw-tafsir-list"></div>
        `;
        const ayahsBox = document.getElementById('ayahs-box');
        if (ayahsBox) reader.insertBefore(toolbar, ayahsBox); else reader.appendChild(toolbar);
        reader.appendChild(tafsirBox);

        const speedSel = document.getElementById('kw-scroll-speed');
        speedSel.value = String(state.autoScrollSpeed);
        speedSel.addEventListener('change', () => {
            state.autoScrollSpeed = Number(speedSel.value) || 28;
            localStorage.setItem('kw_scroll_speed', String(state.autoScrollSpeed));
            const dockSpeed = document.getElementById('kw-dock-speed');
            if (dockSpeed) dockSpeed.value = String(state.autoScrollSpeed);
            if (state.autoScrollTimer) { stopAutoScroll(); toggleAutoScroll(); }
        });

        document.getElementById('kw-autoscroll-btn').addEventListener('click', toggleAutoScroll);
        document.getElementById('kw-serenity-btn').addEventListener('click', () => setSerenityMode(!state.serenity));

        const editionSel = document.getElementById('kw-tafsir-edition');
        editionSel.value = state.currentEdition;
        editionSel.addEventListener('change', () => {
            state.currentEdition = editionSel.value;
            localStorage.setItem('kw_tafsir_edition', state.currentEdition);
            loadTafsir(getCurrentSurahNumber(), state.currentEdition);
        });
        document.getElementById('kw-tafsir-toggle').addEventListener('click', () => {
            const isHidden = tafsirBox.classList.toggle('hidden');
            if (!isHidden) loadTafsir(getCurrentSurahNumber(), state.currentEdition);
        });
    }

    function hookSurahNavigation() {
        if (typeof window.openSurah === 'function' && !window.__kwOpenHooked) {
            window.__kwOpenHooked = true;
            const origOpen = window.openSurah;
            window.openSurah = async function (number) {
                state.lastSurahNumber = number;
                stopAutoScroll();
                const res = await origOpen.apply(this, arguments);
                const tafsirBox = document.getElementById('kw-tafsir-box');
                if (tafsirBox && !tafsirBox.classList.contains('hidden')) loadTafsir(number, state.currentEdition);
                syncIndexIsolation();
                return res;
            };
        }
        if (typeof window.closeReader === 'function' && !window.__kwCloseHooked) {
            window.__kwCloseHooked = true;
            const origClose = window.closeReader;
            window.closeReader = function () {
                stopAutoScroll();
                const res = origClose.apply(this, arguments);
                syncIndexIsolation();
                return res;
            };
        }
        document.querySelectorAll('.nav-btn').forEach(btn => {
            if (btn.dataset.kwHooked) return;
            btn.dataset.kwHooked = '1';
            btn.addEventListener('click', () => setTimeout(syncIndexIsolation, 30));
        });
    }

    window.addEventListener('DOMContentLoaded', () => {
        renderKhatmahCard();
        injectReaderExtensions();
        injectFixedScrollDock();
        hookSurahNavigation();
        syncIndexIsolation();
        setTimeout(() => { hookSurahNavigation(); syncIndexIsolation(); }, 500);
    });
})();
