(() => {
    const HIFZ_KEY = 'rafiq_hifz_tracker_v1';

    function loadRecords() {
        try { return JSON.parse(localStorage.getItem(HIFZ_KEY) || '{}'); } catch (_) { return {}; }
    }

    function saveRecords(data) {
        try { localStorage.setItem(HIFZ_KEY, JSON.stringify(data)); } catch (_) {}
    }

    function getActiveSurah() {
        const last = JSON.parse(localStorage.getItem('lastSurah') || 'null');
        return last && last.number ? last : { number: 1, name: 'سورة الفاتحة' };
    }

    function renderSummary(records) {
        const box = document.getElementById('ht-summary');
        if (!box) return;
        const entries = Object.entries(records);
        if (!entries.length) {
            box.innerHTML = '<div class="muted">لم يُسجّل حفظ بعد — اختر السورة والآية واضغط «حفظ التقدم».</div>';
            return;
        }
        box.innerHTML = entries
            .sort((a, b) => Number(a[0]) - Number(b[0]))
            .slice(0, 8)
            .map(([num, rec]) => `
                <div class="kw-tafsir-item" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span><strong>${rec.name || `سورة ${num}`}</strong> • حتى آية ﴿${rec.ayah || 1}﴾</span>
                    <span class="muted">${rec.reviewedAt || '—'}</span>
                </div>
            `).join('');
    }

    function injectHifzCard() {
        const host = document.getElementById('qop-card')?.parentElement || document.getElementById('tab-quran');
        if (!host || document.getElementById('ht-card')) return;

        const records = loadRecords();
        const active = getActiveSurah();
        const currentRec = records[active.number] || { ayah: 1, reviews: 0 };

        const card = document.createElement('div');
        card.id = 'ht-card';
        card.className = 'kw-card';
        card.innerHTML = `
            <div class="kw-hero">
                <div>
                    <div class="kw-title">مؤقّت الحفظ والمراجعة</div>
                    <div class="muted">متابعة الآيات المحفوظة وتكرار المراجعة • أبو أشرقت</div>
                </div>
                <span class="kw-badge" id="ht-count-badge">${Object.keys(records).length} سور</span>
            </div>
            <div class="kw-row" style="margin-bottom:10px;">
                <select id="ht-surah" class="kw-select">
                    ${Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}">سورة ${i + 1}</option>`).join('')}
                </select>
                <input type="number" id="ht-ayah" class="kw-select" min="1" max="286" value="${currentRec.ayah || 1}" style="width:105px;" placeholder="رقم الآية">
                <button type="button" class="kw-btn" id="ht-save-btn">حفظ التقدم</button>
                <button type="button" class="kw-btn ghost" id="ht-review-btn">تمت المراجعة</button>
            </div>
            <div class="kw-tafsir-list" id="ht-summary"></div>
        `;

        const qopCard = document.getElementById('qop-card');
        if (qopCard && qopCard.nextSibling) host.insertBefore(card, qopCard.nextSibling);
        else host.appendChild(card);

        const surahSel = document.getElementById('ht-surah');
        surahSel.value = String(active.number);
        surahSel.addEventListener('change', () => {
            const rec = loadRecords()[Number(surahSel.value)];
            const ayahInp = document.getElementById('ht-ayah');
            if (ayahInp) ayahInp.value = String(rec?.ayah || 1);
        });

        document.getElementById('ht-save-btn').addEventListener('click', () => {
            const num = Number(surahSel.value) || 1;
            const ayah = Math.max(1, Number(document.getElementById('ht-ayah')?.value || 1));
            const next = loadRecords();
            const surahObj = (window.surahs || []).find(s => s.number === num);
            next[num] = {
                name: surahObj?.name || `سورة ${num}`,
                ayah,
                reviewedAt: new Date().toISOString().slice(0, 10),
                reviews: (next[num]?.reviews || 0) + 1
            };
            saveRecords(next);
            const badge = document.getElementById('ht-count-badge');
            if (badge) badge.innerText = `${Object.keys(next).length} سور`;
            renderSummary(next);
            if (typeof showToast === 'function') showToast(`تم حفظ تقدم سورة ${next[num].name}`);
        });

        document.getElementById('ht-review-btn').addEventListener('click', () => {
            const num = Number(surahSel.value) || 1;
            const next = loadRecords();
            if (!next[num]) {
                next[num] = { name: `سورة ${num}`, ayah: Number(document.getElementById('ht-ayah')?.value || 1), reviews: 1 };
            }
            next[num].reviewedAt = new Date().toISOString().slice(0, 10);
            next[num].reviews = (next[num].reviews || 0) + 1;
            saveRecords(next);
            renderSummary(next);
            if (typeof pulse === 'function') pulse(30);
            if (typeof showToast === 'function') showToast('تم تسجيل مراجعة اليوم');
        });

        renderSummary(records);
    }

    window.addEventListener('DOMContentLoaded', () => {
        injectHifzCard();
        setTimeout(injectHifzCard, 500);
    });
})();
