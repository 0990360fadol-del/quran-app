(() => {
    const REMINDER_KEY = 'rafiq_reminders_v1';

    const DEFAULT_SETTINGS = {
        morningEnabled: true,
        morningTime: '06:30',
        eveningEnabled: true,
        eveningTime: '17:30',
        fridayEnabled: true,
        lastFired: ''
    };

    function loadSettings() {
        try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(REMINDER_KEY) || '{}') }; }
        catch (_) { return { ...DEFAULT_SETTINGS }; }
    }

    function saveSettings(cfg) {
        try { localStorage.setItem(REMINDER_KEY, JSON.stringify(cfg)); } catch (_) {}
    }

    function fireReminder(title, body) {
        if (typeof showToast === 'function') showToast(`${title} — ${body}`);
        if (typeof pulse === 'function') pulse(45);
        if ('Notification' in window && Notification.permission === 'granted') {
            try { new Notification(title, { body, icon: './icon-192.png' }); } catch (_) {}
        }
    }

    function checkReminders() {
        const cfg = loadSettings();
        const now = new Date();
        const dayKey = now.toISOString().slice(0, 10);
        const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        if (cfg.morningEnabled && hm === cfg.morningTime) {
            const k = `${dayKey}-morning`;
            if (cfg.lastFired !== k) {
                cfg.lastFired = k; saveSettings(cfg);
                fireReminder('أذكار الصباح — رفيق المسلم', 'ابدأ يومك بذكر الله وتلاوة وردك.');
            }
        }
        if (cfg.eveningEnabled && hm === cfg.eveningTime) {
            const k = `${dayKey}-evening`;
            if (cfg.lastFired !== k) {
                cfg.lastFired = k; saveSettings(cfg);
                fireReminder('أذكار المساء — رفيق المسلم', 'حصّن نفسك بأذكار المساء والسكينة.');
            }
        }
        if (cfg.fridayEnabled && now.getDay() === 5 && hm === '09:00') {
            const k = `${dayKey}-friday`;
            if (cfg.lastFired !== k) {
                cfg.lastFired = k; saveSettings(cfg);
                fireReminder('يوم الجمعة — رفيق المسلم', 'لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.');
            }
        }
    }

    function injectReminderCard() {
        const host = document.getElementById('rsc-trigger-card')?.parentElement || document.getElementById('tab-quran');
        if (!host || document.getElementById('rb-card')) return;

        const cfg = loadSettings();
        const card = document.createElement('div');
        card.id = 'rb-card';
        card.className = 'kw-card';
        card.innerHTML = `
            <div class="kw-hero">
                <div>
                    <div class="kw-title">تذكيرات الأذكار والجمعة</div>
                    <div class="muted">جدولة محلية تحترم وضع الاهتزاز والصامت • أبو أشرقت</div>
                </div>
                <span class="kw-badge">محلي</span>
            </div>
            <div class="kw-row" style="margin-bottom:10px;">
                <label class="kw-select" style="display:flex; align-items:center; gap:6px; cursor:pointer;">
                    <input type="checkbox" id="rb-morning-chk" ${cfg.morningEnabled ? 'checked' : ''}>
                    <span>الصباح</span>
                    <input type="time" id="rb-morning-time" value="${cfg.morningTime}" style="background:transparent; color:inherit; border:none;">
                </label>
                <label class="kw-select" style="display:flex; align-items:center; gap:6px; cursor:pointer;">
                    <input type="checkbox" id="rb-evening-chk" ${cfg.eveningEnabled ? 'checked' : ''}>
                    <span>المساء</span>
                    <input type="time" id="rb-evening-time" value="${cfg.eveningTime}" style="background:transparent; color:inherit; border:none;">
                </label>
                <label class="kw-select" style="display:flex; align-items:center; gap:6px; cursor:pointer;">
                    <input type="checkbox" id="rb-friday-chk" ${cfg.fridayEnabled ? 'checked' : ''}>
                    <span>تذكير الجمعة (الكهف)</span>
                </label>
            </div>
            <div class="kw-row">
                <button type="button" class="kw-btn" id="rb-save-btn">حفظ التذكيرات</button>
                <button type="button" class="kw-btn ghost" id="rb-test-btn">اختبار تذكير</button>
            </div>
        `;

        const rscCard = document.getElementById('rsc-trigger-card');
        if (rscCard && rscCard.nextSibling) host.insertBefore(card, rscCard.nextSibling);
        else host.appendChild(card);

        document.getElementById('rb-save-btn').addEventListener('click', () => {
            const next = {
                morningEnabled: document.getElementById('rb-morning-chk').checked,
                morningTime: document.getElementById('rb-morning-time').value || '06:30',
                eveningEnabled: document.getElementById('rb-evening-chk').checked,
                eveningTime: document.getElementById('rb-evening-time').value || '17:30',
                fridayEnabled: document.getElementById('rb-friday-chk').checked,
                lastFired: cfg.lastFired
            };
            saveSettings(next);
            if ('Notification' in window && Notification.permission === 'default') {
                Notification.requestPermission().catch(() => {});
            }
            if (typeof showToast === 'function') showToast('تم حفظ إعدادات التذكير');
        });

        document.getElementById('rb-test-btn').addEventListener('click', () => {
            fireReminder('تذكير تجريبي — رفيق المسلم', 'أذكار الصباح والمساء وسورة الكهف يوم الجمعة.');
        });
    }

    window.addEventListener('DOMContentLoaded', () => {
        injectReminderCard();
        setTimeout(injectReminderCard, 500);
        setInterval(checkReminders, 30000);
    });
})();
