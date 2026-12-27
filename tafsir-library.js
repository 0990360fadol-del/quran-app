(() => {
    const CACHE_PREFIX = 'rafiq_tafsir_lib_v1_';
    const EDITION_KEY = 'rafiq_tafsir_edition_v1';

    const EDITIONS = [
        { id: 'ar.muyassar', name: 'التفسير الميسر' },
        { id: 'ar.jalalayn', name: 'تفسير الجلالين' },
        { id: 'ar.qurtubi', name: 'تفسير القرطبي' },
        { id: 'ar.baghawi', name: 'تفسير البغوي' },
        { id: 'ar.saadi', name: 'تفسير السعدي' },
        { id: 'ar.tabari', name: 'تفسير الطبري' }
    ];

    const state = {
        edition: localStorage.getItem(EDITION_KEY) || 'ar.muyassar',
        surahNumber: 1,
        surahName: 'سورة الفاتحة',
        ayahs: [],
        filterQuery: '',
        selectedAyah: 'all'
    };

    function getActiveSurahNumber() {
        const last = JSON.parse(localStorage.getItem('lastSurah') || 'null');
        if (last && last.number) {
            state.surahNumber = Number(last.number);
            state.surahName = last.name || `سورة ${last.number}`;
        }
        return state.surahNumber;
    }

    function getCacheKey(surahNum, edition) {
        return `${CACHE_PREFIX}${edition}_${surahNum}`;
    }

    function populateAyahSelect(count) {
        const sel = document.getElementById('tl-ayah-select');
        if (!sel) return;
        const prev = state.selectedAyah;
        const options = ['<option value="all">كل آيات السورة</option>'];
        for (let i = 1; i <= count; i += 1) {
            options.push(`<option value="${i}">آية ${i}</option>`);
        }
        sel.innerHTML = options.join('');
        sel.value = [...sel.options].some(o => o.value === String(prev)) ? String(prev) : 'all';
    }

    function renderItems() {
        const listEl = document.getElementById('tl-list');
        const countEl = document.getElementById('tl-count');
        if (!listEl) return;

        const q = (state.filterQuery || '').trim();
        const filtered = state.ayahs.filter(item => {
            const matchAyah = state.selectedAyah === 'all' || String(item.numberInSurah) === String(state.selectedAyah);
            const matchText = !q || item.text.includes(q) || String(item.numberInSurah) === q;
            return matchAyah && matchText;
        });

        if (countEl) countEl.innerText = `المعروض: ${filtered.length} من ${state.ayahs.length} آية`;

        if (!filtered.length) {
            listEl.innerHTML = '<div class="muted" style="text-align:center; padding:14px;">لا توجد نتائج تفسير مطابقة.</div>';
            return;
        }

        listEl.innerHTML = filtered.map((item) => `
            <div class="tl-item">
                <div class="tl-item-top">
                    <span class="tl-ayah-badge">${state.surahName} • آية ﴿${item.numberInSurah}﴾</span>
                    <button type="button" class="tl-copy-btn" onclick="window.RafiqTafsir.copyAyah(${item.numberInSurah})">نسخ التفسير</button>
                </div>
                <div class="tl-text">${item.text}</div>
            </div>
        `).join('');
    }

    async function loadTafsir(surahNum = getActiveSurahNumber(), edition = state.edition) {
        state.surahNumber = Number(surahNum) || 1;
        state.edition = edition || 'ar.muyassar';
        localStorage.setItem(EDITION_KEY, state.edition);

        const sourceEl = document.getElementById('tl-source');
        const key = getCacheKey(state.surahNumber, state.edition);
        const cached = localStorage.getItem(key);

        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                state.surahName = parsed.surahName || state.surahName;
                state.ayahs = parsed.ayahs || [];
                populateAyahSelect(state.ayahs.length);
                renderItems();
                if (sourceEl) sourceEl.innerText = navigator.onLine ? 'محدّث + ذاكرة محلية' : 'وضع أوف لاين (محفوظ)';
                if (!navigator.onLine) return;
            } catch (_) {}
        }

        if (sourceEl) sourceEl.innerText = 'جاري جلب التفسير...';
        try {
            const res = await fetch(`https://api.alquran.cloud/v1/surah/${state.surahNumber}/${state.edition}`);
            const data = await res.json();
            if (!data || !data.data) throw new Error('no_data');

            state.surahName = data.data.name || `سورة ${state.surahNumber}`;
            state.ayahs = (data.data.ayahs || []).map(a => ({
                numberInSurah: a.numberInSurah,
                text: a.text
            }));

            try {
                localStorage.setItem(key, JSON.stringify({
                    surahName: state.surahName,
                    ayahs: state.ayahs
                }));
            } catch (_) {}

            populateAyahSelect(state.ayahs.length);
            renderItems();
            if (sourceEl) sourceEl.innerText = 'متصل • محفوظ أوف لاين';
        } catch (_) {
            if (!state.ayahs.length) {
                const listEl = document.getElementById('tl-list');
                if (listEl) listEl.innerHTML = '<div class="muted" style="text-align:center; padding:14px;">تعذر تحميل التفسير حالياً، جرّب مصدراً آخر أو تحقق من الاتصال.</div>';
            }
            if (sourceEl) sourceEl.innerText = 'تعذر التحديث المباشر';
        }
    }

    function injectTafsirLibrary() {
        const reader = document.getElementById('surah-reader');
        if (!reader || document.getElementById('tl-card')) return;

        const editionSelectHtml = EDITIONS.map(
            e => `<option value="${e.id}">${e.name}</option>`
        ).join('');

        const card = document.createElement('div');
        card.id = 'tl-card';
        card.className = 'tl-card';
        card.innerHTML = `
            <div class="tl-head">
                <div>
                    <div class="tl-title">مكتبة التفاسير المعتمدة</div>
                    <div class="muted">رفيق المسلم (v15) • إعداد وتطوير: أبو أشرقت</div>
                </div>
                <button type="button" class="tl-btn ghost" id="tl-reload-btn">تحديث السورة</button>
            </div>

            <div class="tl-controls">
                <select id="tl-edition-select" class="tl-select" aria-label="اختر التفسير">${editionSelectHtml}</select>
                <select id="tl-ayah-select" class="tl-select" aria-label="اختر الآية">
                    <option value="all">كل آيات السورة</option>
                </select>
                <input type="text" id="tl-search-input" class="tl-input" placeholder="ابحث داخل التفسير أو برقم الآية...">
            </div>

            <div class="tl-status">
                <span id="tl-count">جاري التحضير...</span>
                <span id="tl-source">جاهز</span>
            </div>

            <div class="tl-list" id="tl-list"></div>
        `;

        reader.appendChild(card);

        const editionSel = document.getElementById('tl-edition-select');
        editionSel.value = state.edition;
        editionSel.addEventListener('change', () => {
            loadTafsir(getActiveSurahNumber(), editionSel.value);
        });

        document.getElementById('tl-ayah-select').addEventListener('change', (e) => {
            state.selectedAyah = e.target.value;
            renderItems();
        });

        document.getElementById('tl-search-input').addEventListener('input', (e) => {
            state.filterQuery = e.target.value;
            renderItems();
        });

        document.getElementById('tl-reload-btn').addEventListener('click', () => {
            loadTafsir(getActiveSurahNumber(), state.edition);
        });

        loadTafsir(getActiveSurahNumber(), state.edition);
    }

    function hookOpenSurah() {
        if (typeof window.openSurah !== 'function' || window.__tlOpenSurahHooked) return;
        window.__tlOpenSurahHooked = true;
        const orig = window.openSurah;
        window.openSurah = async function (number) {
            state.selectedAyah = 'all';
            state.filterQuery = '';
            const searchInp = document.getElementById('tl-search-input');
            if (searchInp) searchInp.value = '';
            const res = await orig.apply(this, arguments);
            loadTafsir(number, state.edition);
            return res;
        };
    }

    window.RafiqTafsir = {
        openEdition: (editionId) => {
            const sel = document.getElementById('tl-edition-select');
            if (sel) sel.value = editionId;
            loadTafsir(getActiveSurahNumber(), editionId);
        },
        copyAyah: async (ayahNum) => {
            const item = state.ayahs.find(a => a.numberInSurah === ayahNum);
            if (!item) return;
            const edName = EDITIONS.find(e => e.id === state.edition)?.name || state.edition;
            const msg = `${state.surahName} — آية (${ayahNum}) [${edName}]:\n${item.text}\n| رفيق المسلم — أبو أشرقت`;
            if (navigator.clipboard) { try { await navigator.clipboard.writeText(msg); } catch (_) {} }
            if (typeof showToast === 'function') showToast('تم نسخ التفسير');
        }
    };

    window.addEventListener('DOMContentLoaded', () => {
        injectTafsirLibrary();
        hookOpenSurah();
        setTimeout(hookOpenSurah, 500);
    });
})();
