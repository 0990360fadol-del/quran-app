(() => {
    const JUZ_SURAHS = {
        1: [1, 2], 2: [2], 3: [2, 3], 4: [3, 4], 5: [4], 6: [4, 5], 7: [5, 6], 8: [6, 7],
        9: [7, 8], 10: [8, 9], 11: [9, 10, 11], 12: [11, 12], 13: [12, 13, 14], 14: [15, 16],
        15: [17, 18], 16: [18, 19, 20], 17: [21, 22], 18: [23, 24, 25], 19: [25, 26, 27],
        20: [27, 28, 29], 21: [29, 30, 31, 32, 33], 22: [33, 34, 35, 36], 23: [36, 37, 38, 39],
        24: [39, 40, 41], 25: [41, 42, 43, 44, 45], 26: [46, 47, 48, 49, 50, 51],
        27: [51, 52, 53, 54, 55, 56, 57], 28: [58, 59, 60, 61, 62, 63, 64, 65, 66],
        29: [67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77],
        30: [78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]
    };

    const PRESETS = {
        daily: [1, 18, 36, 67, 112, 113, 114],
        amma: JUZ_SURAHS[30]
    };

    const TAFSIR_EDITIONS = ['ar.muyassar', 'ar.jalalayn'];
    let isDownloading = false;

    function countCachedSurahs() {
        let count = 0;
        for (let i = 1; i <= 114; i += 1) {
            if (localStorage.getItem(`surah_${i}`)) count += 1;
        }
        return count;
    }

    function updateStatusUI(labelText, pct) {
        const countEl = document.getElementById('qop-cached-count');
        const statusEl = document.getElementById('qop-status');
        const fillEl = document.getElementById('qop-fill');
        if (countEl) countEl.innerText = `المحفوظ محلياً: ${countCachedSurahs()} / 114 سورة`;
        if (statusEl && labelText) statusEl.innerText = labelText;
        if (fillEl && typeof pct === 'number') fillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    }

    async function cacheSingleSurah(num) {
        const surahKey = `surah_${num}`;
        if (!localStorage.getItem(surahKey)) {
            const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`);
            const data = await res.json();
            if (data?.data?.ayahs) {
                localStorage.setItem(surahKey, JSON.stringify(data.data.ayahs));
            }
        }
        for (const ed of TAFSIR_EDITIONS) {
            const tKey = `rafiq_tafsir_lib_v1_${ed}_${num}`;
            if (!localStorage.getItem(tKey)) {
                try {
                    const tres = await fetch(`https://api.alquran.cloud/v1/surah/${num}/${ed}`);
                    const tdata = await tres.json();
                    if (tdata?.data?.ayahs) {
                        localStorage.setItem(tKey, JSON.stringify({
                            surahName: tdata.data.name || `سورة ${num}`,
                            ayahs: tdata.data.ayahs.map(a => ({ numberInSurah: a.numberInSurah, text: a.text }))
                        }));
                    }
                } catch (_) {}
            }
        }
    }

    async function downloadSurahList(list, title) {
        if (isDownloading) return;
        if (!navigator.onLine) {
            if (typeof showToast === 'function') showToast('يلزم اتصال إنترنت للتحميل المسبق');
            return;
        }
        isDownloading = true;
        const unique = [...new Set(list)].filter(n => n >= 1 && n <= 114);
        let done = 0;
        updateStatusUI(`جاري تحميل ${title}...`, 2);

        for (const num of unique) {
            try {
                await cacheSingleSurah(num);
            } catch (_) {}
            done += 1;
            updateStatusUI(`تمت معالجة ${done} من ${unique.length} (${title})`, Math.round((done / unique.length) * 100));
        }

        isDownloading = false;
        updateStatusUI(`اكتمل تجهيز ${title} للقراءة أوف لاين`, 100);
        if (typeof showToast === 'function') showToast(`تم حفظ ${title} محلياً`);
    }

    function clearCachedSurahsAndTafsir() {
        if (isDownloading) return;
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (!k) continue;
            if (/^surah_\d+$/.test(k) || k.startsWith('rafiq_tafsir_lib_v1_') || k.startsWith('rafiq_tafsir_v1_')) {
                keysToRemove.push(k);
            }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
        updateStatusUI('تم تفريغ السور والتفاسير المحفوظة محلياً', 0);
        if (typeof showToast === 'function') showToast('تم مسح حزمة الأوف لاين');
    }

    function injectPackCard() {
        const khatmahCard = document.getElementById('kw-khatmah-card');
        const quranTab = document.getElementById('tab-quran');
        const host = khatmahCard?.parentElement || quranTab;
        if (!host || document.getElementById('qop-card')) return;

        const juzOptions = Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">الجزء ${i + 1}</option>`).join('');
        const surahOptions = Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}">سورة ${i + 1}</option>`).join('');

        const card = document.createElement('div');
        card.id = 'qop-card';
        card.className = 'kw-card';
        card.innerHTML = `
            <div class="kw-hero">
                <div>
                    <div class="kw-title">حزمة التحميل المسبق (أوف لاين)</div>
                    <div class="muted" id="qop-cached-count">المحفوظ محلياً: 0 / 114 سورة</div>
                </div>
                <span class="kw-badge">v15 • أبو أشرقت</span>
            </div>

            <div class="kw-row" style="margin-bottom:10px;">
                <button type="button" class="kw-btn" id="qop-daily-btn">الأوراد اليومية (الكهف، يس، الملك...)</button>
                <button type="button" class="kw-btn ghost" id="qop-amma-btn">جزء عمّ كاملاً</button>
                <button type="button" class="kw-btn ghost" id="qop-clear-btn">تفريغ الحزمة</button>
            </div>

            <div class="kw-row" style="margin-bottom:10px;">
                <select id="qop-juz-select" class="kw-select">${juzOptions}</select>
                <button type="button" class="kw-btn ghost" id="qop-juz-btn">تحميل الجزء</button>
                <select id="qop-surah-select" class="kw-select">${surahOptions}</select>
                <button type="button" class="kw-btn ghost" id="qop-surah-btn">تحميل السورة</button>
            </div>

            <div class="kw-progress"><div class="kw-progress-fill" id="qop-fill"></div></div>
            <div class="muted" id="qop-status">جاهز لتخزين النصوص والتفسير الميسر والجلالين محلياً.</div>
        `;

        if (khatmahCard && khatmahCard.nextSibling) {
            host.insertBefore(card, khatmahCard.nextSibling);
        } else {
            host.appendChild(card);
        }

        document.getElementById('qop-daily-btn').addEventListener('click', () => downloadSurahList(PRESETS.daily, 'الأوراد اليومية'));
        document.getElementById('qop-amma-btn').addEventListener('click', () => downloadSurahList(PRESETS.amma, 'جزء عمّ'));
        document.getElementById('qop-juz-btn').addEventListener('click', () => {
            const juz = Number(document.getElementById('qop-juz-select')?.value || 30);
            downloadSurahList(JUZ_SURAHS[juz] || [], `الجزء ${juz}`);
        });
        document.getElementById('qop-surah-btn').addEventListener('click', () => {
            const num = Number(document.getElementById('qop-surah-select')?.value || 1);
            downloadSurahList([num], `سورة ${num}`);
        });
        document.getElementById('qop-clear-btn').addEventListener('click', clearCachedSurahsAndTafsir);

        updateStatusUI(null, Math.round((countCachedSurahs() / 114) * 100));
    }

    window.addEventListener('DOMContentLoaded', () => {
        injectPackCard();
        setTimeout(injectPackCard, 400);
    });
})();
