(() => {
    const PRAYER_ORDER = [
        ['الفجر', 'Fajr'],
        ['الظهر', 'Dhuhr'],
        ['العصر', 'Asr'],
        ['المغرب', 'Maghrib'],
        ['العشاء', 'Isha']
    ];

    const KAABA_SVG = `
        <svg class="aak-kaaba-svg" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
                <linearGradient id="kaabaGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#ffe58f"/>
                    <stop offset="100%" stop-color="#d49b1a"/>
                </linearGradient>
            </defs>
            <ellipse cx="60" cy="102" rx="38" ry="8" fill="rgba(245,197,66,0.22)"/>
            <polygon points="24,42 60,26 96,42 60,58" fill="#1b221f" stroke="#f5c542" stroke-width="1.5"/>
            <polygon points="24,42 60,58 60,96 24,80" fill="#101413" stroke="#2c3833" stroke-width="1.2"/>
            <polygon points="60,58 96,42 96,80 60,96" fill="#0b0e0d" stroke="#2c3833" stroke-width="1.2"/>
            <polygon points="24,54 60,70 96,54 96,63 60,79 24,63" fill="url(#kaabaGold)"/>
            <rect x="67" y="65" width="12" height="15" rx="2" fill="#2b1d07" stroke="#ffe58f" stroke-width="1.2"/>
        </svg>
    `;

    let lastTriggeredKey = '';
    let fallbackAudioCtx = null;

    function ensureAdhanModal() {
        if (document.getElementById('aak-modal')) return;

        const modal = document.createElement('div');
        modal.id = 'aak-modal';
        modal.className = 'aak-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
            <div class="aak-card">
                <div class="aak-stage">
                    <div class="aak-halo">
                        <div class="aak-kaaba-frame">
                            <img src="./kaaba-anim.png" alt="البيت الحرام" onload="this.nextElementSibling.style.display='none'" onerror="this.style.display='none'">
                            ${KAABA_SVG}
                        </div>
                    </div>
                    <div class="aak-tag">رفيق المسلم • أبو أشرقت</div>
                    <div class="aak-prayer-name" id="aak-prayer-title">أذان المغرب</div>
                </div>
                <div class="aak-body">
                    <div class="aak-sub" id="aak-prayer-sub">حَيَّ عَلَى الصَّلَاةِ • حَيَّ عَلَى الْفَلَاحِ</div>
                    <div class="aak-eq" aria-hidden="true">
                        <span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <div class="aak-actions">
                        <button type="button" class="aak-btn gold" id="aak-stop-btn">إيقاف الأذان</button>
                        <button type="button" class="aak-btn primary" id="aak-close-btn">إخفاء النافذة</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('aak-stop-btn').addEventListener('click', stopAdhanAlert);
        document.getElementById('aak-close-btn').addEventListener('click', closeAdhanModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeAdhanModal();
        });
    }

    function stopFallbackChime() {
        if (fallbackAudioCtx) {
            try { fallbackAudioCtx.close(); } catch (_) {}
            fallbackAudioCtx = null;
        }
    }

    function playGentleChime() {
        try {
            stopFallbackChime();
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            fallbackAudioCtx = ctx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, ctx.currentTime);
            gain.gain.setValueAtTime(0.07, ctx.currentTime);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 1.2);
        } catch (_) {}
    }

    function sendSystemNotification(prayerName) {
        if (!('Notification' in window)) return;
        if (Notification.permission === 'granted') {
            try {
                new Notification(`أذان ${prayerName} — رفيق المسلم`, {
                    body: 'حان الآن موعد الصلاة، تقبل الله منا ومنكم.',
                    icon: './icon-192.png'
                });
            } catch (_) {}
        }
    }

    async function triggerAdhanAlert(prayerName, timeLabel = '') {
        ensureAdhanModal();
        const titleEl = document.getElementById('aak-prayer-title');
        const subEl = document.getElementById('aak-prayer-sub');
        const modal = document.getElementById('aak-modal');

        if (titleEl) titleEl.innerText = `أذان ${prayerName}`;
        if (subEl) {
            subEl.innerText = timeLabel
                ? `دخل وقت صلاة ${prayerName} (${timeLabel}) — حَيَّ عَلَى الصَّلَاةِ`
                : 'حَيَّ عَلَى الصَّلَاةِ • حَيَّ عَلَى الْفَلَاحِ';
        }
        if (modal) modal.classList.add('open');

        if (typeof pulse === 'function') pulse(90);
        sendSystemNotification(prayerName);

        const audio = document.getElementById('adhan-audio');
        if (audio) {
            if (!audio.src && typeof updateAudioSource === 'function') updateAudioSource();
            try {
                audio.currentTime = 0;
                await audio.play();
                return;
            } catch (_) {}
        }
        playGentleChime();
    }

    function stopAdhanAlert() {
        const audio = document.getElementById('adhan-audio');
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
        stopFallbackChime();
        closeAdhanModal();
    }

    function closeAdhanModal() {
        document.getElementById('aak-modal')?.classList.remove('open');
    }

    function requestNotificationPermissionIfNeeded() {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
        }
    }

    function injectPrayerControls() {
        const adhanCard = document.getElementById('adhan-audio')?.closest('.card');
        if (!adhanCard || document.getElementById('aak-test-bar')) return;

        const bar = document.createElement('div');
        bar.id = 'aak-test-bar';
        bar.className = 'aak-test-bar';
        bar.innerHTML = `
            <button type="button" class="mini-btn" id="aak-preview-btn">معاينة الأذان والبيت الحرام</button>
            <button type="button" class="mini-btn" id="aak-perm-btn">تفعيل إشعارات النظام</button>
        `;
        adhanCard.appendChild(bar);

        document.getElementById('aak-preview-btn').addEventListener('click', () => {
            triggerAdhanAlert('المغرب', 'معاينة');
        });
        document.getElementById('aak-perm-btn').addEventListener('click', () => {
            requestNotificationPermissionIfNeeded();
            if (typeof showToast === 'function') showToast('تم طلب صلاحية الإشعارات');
        });
    }

    function checkPrayerClock() {
        const toggle = document.getElementById('adhan-alert-toggle');
        const enabled = toggle ? toggle.checked : (localStorage.getItem('adhanAlert') === 'on');
        if (!enabled) return;

        const timings = window.latestTimings;
        if (!timings) return;

        const now = new Date();
        const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        for (const [arName, key] of PRAYER_ORDER) {
            const raw = timings[key];
            if (!raw) continue;
            const clean = String(raw).slice(0, 5);
            const triggerKey = `${now.toISOString().slice(0, 10)}-${arName}-${clean}`;
            if (clean === hm && lastTriggeredKey !== triggerKey) {
                lastTriggeredKey = triggerKey;
                triggerAdhanAlert(arName, clean);
                break;
            }
        }
    }

    window.RafiqAdhanAlert = {
        trigger: triggerAdhanAlert,
        stop: stopAdhanAlert
    };

    window.addEventListener('DOMContentLoaded', () => {
        ensureAdhanModal();
        injectPrayerControls();
        setInterval(checkPrayerClock, 15000);
    });
})();
