(() => {
    const BRAND_PRIMARY = '#087f5b';
    const BRAND_DARK = '#054a35';
    const BRAND_GOLD = '#f5c542';

    function ensureShareModal() {
        if (document.getElementById('rsc-modal')) return;

        const style = document.createElement('style');
        style.id = 'rsc-style';
        style.textContent = `
            .rsc-modal {
                position: fixed; inset: 0; z-index: 9850; display: none; place-items: center;
                padding: 16px; background: rgba(6, 14, 11, 0.72); backdrop-filter: blur(8px);
            }
            .rsc-modal.open { display: grid; }
            .rsc-card {
                width: 100%; max-width: 440px; background: var(--card); color: var(--text);
                border: 1px solid rgba(8, 127, 91, 0.35); border-radius: 22px; padding: 16px;
                box-shadow: 0 24px 55px rgba(0, 0, 0, 0.35);
            }
            .rsc-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
            .rsc-canvas-wrap {
                border-radius: 18px; overflow: hidden; border: 1px solid var(--border);
                background: #07261c; margin-bottom: 12px;
            }
            .rsc-canvas-wrap canvas { width: 100%; height: auto; display: block; }
            .rsc-textarea {
                width: 100%; min-height: 82px; padding: 10px 12px; border-radius: 12px;
                border: 1px solid var(--border); background: var(--bg); color: var(--text);
                font-family: 'Amiri', serif; font-size: 1.05rem; margin-bottom: 10px; resize: vertical;
            }
            .rsc-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        `;
        document.head.appendChild(style);

        const modal = document.createElement('div');
        modal.id = 'rsc-modal';
        modal.className = 'rsc-modal';
        modal.innerHTML = `
            <div class="rsc-card" role="dialog" aria-modal="true" aria-label="بطاقة مشاركة مزخرفة">
                <div class="rsc-head">
                    <strong style="color:var(--primary); font-family:'Aref Ruqaa',serif; font-size:1.25rem;">بطاقة مشاركة رفيق المسلم</strong>
                    <button type="button" class="mini-btn" id="rsc-close">إغلاق</button>
                </div>
                <div class="rsc-canvas-wrap">
                    <canvas id="rsc-canvas" width="1080" height="1080"></canvas>
                </div>
                <input type="text" id="rsc-ref" class="qsr-input" style="width:100%; margin-bottom:8px;" value="القرآن الكريم • رفيق المسلم" placeholder="المصدر أو السورة والآية">
                <textarea id="rsc-text" class="rsc-textarea" placeholder="اكتب الآية أو الفائدة أو التفسير...">﴿إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ﴾</textarea>
                <div class="rsc-actions">
                    <button type="button" class="kw-btn" id="rsc-render">تحديث البطاقة</button>
                    <button type="button" class="kw-btn ghost" id="rsc-download">حفظ صورة PNG</button>
                    <button type="button" class="kw-btn ghost" id="rsc-share-img">مشاركة</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('rsc-close').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
        document.getElementById('rsc-render').addEventListener('click', drawCard);
        document.getElementById('rsc-download').addEventListener('click', downloadCard);
        document.getElementById('rsc-share-img').addEventListener('click', shareCard);
        drawCard();
    }

    function wrapArabicLines(ctx, text, maxWidth) {
        const words = (text || '').trim().split(/\s+/).filter(Boolean);
        const lines = [];
        let line = '';
        for (const w of words) {
            const test = line ? `${line} ${w}` : w;
            if (ctx.measureText(test).width > maxWidth && line) {
                lines.push(line);
                line = w;
            } else {
                line = test;
            }
        }
        if (line) lines.push(line);
        return lines;
    }

    function drawCard() {
        const canvas = document.getElementById('rsc-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, BRAND_DARK);
        grad.addColorStop(0.55, BRAND_PRIMARY);
        grad.addColorStop(1, '#072219');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(245, 197, 66, 0.72)';
        ctx.lineWidth = 6;
        ctx.strokeRect(44, 44, w - 88, h - 88);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(64, 64, w - 128, h - 128);

        ctx.direction = 'rtl';
        ctx.textAlign = 'center';

        ctx.fillStyle = BRAND_GOLD;
        ctx.font = 'bold 48px "Aref Ruqaa", "Amiri", serif';
        ctx.fillText('رفيق المسلم • v15', w / 2, 165);

        const refText = document.getElementById('rsc-ref')?.value.trim() || 'القرآن الكريم';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.font = 'bold 32px "Tajawal", sans-serif';
        ctx.fillText(refText, w / 2, 232);

        const bodyText = document.getElementById('rsc-text')?.value.trim() || '';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px "Amiri", serif';
        const lines = wrapArabicLines(ctx, bodyText, w - 190).slice(0, 8);
        const startY = Math.max(330, (h - lines.length * 92) / 2);
        lines.forEach((line, i) => {
            ctx.fillText(line, w / 2, startY + i * 92);
        });

        ctx.fillStyle = BRAND_GOLD;
        ctx.font = 'bold 30px "Tajawal", sans-serif';
        ctx.fillText('إعداد وتطوير: أبو أشرقت', w / 2, h - 122);
    }

    function downloadCard() {
        const canvas = document.getElementById('rsc-canvas');
        if (!canvas) return;
        const a = document.createElement('a');
        a.download = 'rafiq-muslim-card.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
        if (typeof showToast === 'function') showToast('تم حفظ البطاقة PNG');
    }

    async function shareCard() {
        const canvas = document.getElementById('rsc-canvas');
        if (!canvas) return;
        canvas.toBlob(async (blob) => {
            if (!blob) return;
            const file = new File([blob], 'rafiq-muslim-card.png', { type: 'image/png' });
            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ title: 'رفيق المسلم — أبو أشرقت', files: [file] });
                    return;
                } catch (_) {}
            }
            downloadCard();
        }, 'image/png');
    }

    function openModal(text, ref) {
        ensureShareModal();
        if (typeof text === 'string' && text.trim()) {
            const ta = document.getElementById('rsc-text');
            if (ta) ta.value = text.trim();
        }
        if (typeof ref === 'string' && ref.trim()) {
            const inp = document.getElementById('rsc-ref');
            if (inp) inp.value = ref.trim();
        }
        drawCard();
        document.getElementById('rsc-modal')?.classList.add('open');
    }

    function closeModal() {
        document.getElementById('rsc-modal')?.classList.remove('open');
    }

    function injectTriggerButton() {
        const host = document.getElementById('ht-card')?.parentElement || document.getElementById('tab-quran');
        if (!host || document.getElementById('rsc-trigger-card')) return;
        const card = document.createElement('div');
        card.id = 'rsc-trigger-card';
        card.className = 'kw-card';
        card.innerHTML = `
            <div class="kw-hero" style="margin-bottom:0; padding-bottom:0; border-bottom:none;">
                <div>
                    <div class="kw-title">بطاقات المشاركة المزخرفة</div>
                    <div class="muted">توليد صورة PNG بهوية #087f5b وتوقيع أبو أشرقت</div>
                </div>
                <button type="button" class="kw-btn" id="rsc-open-btn">إنشاء بطاقة</button>
            </div>
        `;
        const htCard = document.getElementById('ht-card');
        if (htCard && htCard.nextSibling) host.insertBefore(card, htCard.nextSibling);
        else host.appendChild(card);

        document.getElementById('rsc-open-btn').addEventListener('click', () => {
            const verse = document.querySelector('.kw-verse-text')?.innerText || '';
            const ref = document.querySelector('.kw-daily-verse .muted')?.innerText || 'رفيق المسلم';
            openModal(verse, ref);
        });
    }

    window.RafiqShareCard = { open: openModal, close: closeModal };
    window.addEventListener('DOMContentLoaded', () => {
        ensureShareModal();
        injectTriggerButton();
        setTimeout(injectTriggerButton, 500);
    });
})();
