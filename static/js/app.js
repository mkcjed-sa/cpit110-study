/* ===========================================================
   CPIT 110 — منطق الواجهة: اللغة، تلوين الكود، ومحرّك الكويز
   =========================================================== */

/* ------------------------------------------------ اللغة */
(function () {
    const saved = localStorage.getItem('cpit110_lang');
    if (saved === 'en') document.body.classList.add('lang-en');

    const btn = document.getElementById('langBtn');
    function sync() {
        const en = document.body.classList.contains('lang-en');
        document.documentElement.lang = en ? 'en' : 'ar';
        document.documentElement.dir = en ? 'ltr' : 'rtl';
        if (btn) btn.textContent = en ? 'ع' : 'EN';
    }
    sync();
    if (btn) {
        btn.addEventListener('click', () => {
            document.body.classList.toggle('lang-en');
            localStorage.setItem('cpit110_lang',
                document.body.classList.contains('lang-en') ? 'en' : 'ar');
            sync();
        });
    }
})();

function isEN() { return document.body.classList.contains('lang-en'); }
function T(ar, en) { return isEN() ? en : ar; }

/* ------------------------------------------------ تلوين بسيط للكود */
/** يطبّق الدالة على النص الواقع خارج وسوم HTML فقط. */
function outsideTags(html, fn) {
    return html.split(/(<[^>]*>)/).map(p => p.charAt(0) === '<' ? p : fn(p)).join('');
}

function highlightCode() {
    const KW = ['def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not',
        'and', 'or', 'break', 'continue', 'import', 'print', 'input', 'eval',
        'int', 'float', 'str', 'bool', 'range', 'format', 'True', 'False', 'None',
        'max', 'min', 'abs', 'round', 'pow'];
    document.querySelectorAll('pre.code').forEach(pre => {
        if (pre.dataset.hl) return;
        pre.dataset.hl = '1';
        let html = pre.textContent
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        html = html.replace(/(#[^\n]*)/g, '\u0000C\u0001$1\u0000/\u0001');
        html = outsideTags(html, part =>
            part.replace(/("[^"\n]*"|'[^'\n]*')/g, '\u0000S\u0001$1\u0000/\u0001'));

        // الكلمات المفتاحية والأرقام تُلوَّن خارج الوسوم فقط،
        // حتى لا تُلمس أسماء الأصناف داخل <span class="str"> مثلاً.
        html = outsideTags(html, part =>
            part.replace(/\b(\d+\.?\d*)\b/g, '\u0000N\u0001$1\u0000/\u0001'));
        html = outsideTags(html, part => {
            KW.forEach(k => {
                part = part.replace(new RegExp('\\b' + k + '\\b', 'g'),
                    '\u0000K\u0001' + k + '\u0000/\u0001');
            });
            return part;
        });
        const CLS = {C: 'cmt', S: 'str', N: 'num', K: 'kw'};
        html = html.replace(/\u0000([CSNK])\u0001/g, (m, c) => '<span class="' + CLS[c] + '">')
                   .replace(/\u0000\/\u0001/g, '</span>');
        pre.innerHTML = html;
    });
}

/* ------------------------------------------------ محرّك الكويز */
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function startQuiz(url, box, progressKey) {
    box.innerHTML = '<p style="text-align:center;color:#64748b">' +
        T('جارٍ التحميل…', 'Loading…') + '</p>';

    fetch(url).then(r => r.json()).then(questions => {
        if (!questions.length) {
            box.innerHTML = '<p>' + T('لا توجد أسئلة.', 'No questions.') + '</p>';
            return;
        }
        runQuiz(questions, box, progressKey);
    });
}

function runQuiz(questions, box, progressKey) {
    let idx = 0, score = 0, answered = false;
    const log = [];

    function render() {
        const q = questions[idx];
        answered = false;

        box.innerHTML = `
            <div class="q-head">
                <span class="q-counter">${T('سؤال', 'Question')} ${idx + 1} / ${questions.length}</span>
                <span style="color:#64748b">${T('الصحيحة', 'Correct')}: <b>${score}</b></span>
            </div>
            <div class="q-progress"><i style="width:${(idx / questions.length) * 100}%"></i></div>
            <div class="q-text">${esc(q.q_en)}</div>
            <div class="q-text-ar">${esc(q.q_ar)}</div>
            <div id="opts"></div>
            <div class="feedback" id="fb"></div>
            <div style="margin-top:16px; text-align:end">
                <button class="btn" id="nextBtn" disabled>
                    ${idx + 1 === questions.length ? T('إظهار النتيجة', 'Show result') : T('التالي', 'Next')}
                </button>
            </div>`;

        const opts = box.querySelector('#opts');
        q.options.forEach((o, i) => {
            const b = document.createElement('button');
            b.className = 'opt';
            b.dataset.oid = o.id;
            b.innerHTML = '<span class="letter">' + LETTERS[i] + '</span>' + esc(o.text);
            b.addEventListener('click', () => choose(b, o, q));
            opts.appendChild(b);
        });

        box.querySelector('#nextBtn').addEventListener('click', () => {
            idx++;
            if (idx < questions.length) render(); else finish();
        });
    }

    function choose(btn, opt, q) {
        if (answered) return;
        answered = true;
        const ok = opt.id === q.answer;
        if (ok) score++;

        box.querySelectorAll('.opt').forEach(b => {
            b.disabled = true;
            if (b.dataset.oid === q.answer) b.classList.add('correct');
        });
        if (!ok) btn.classList.add('wrong');

        const fb = box.querySelector('#fb');
        fb.className = 'feedback show ' + (ok ? 'ok' : 'no');
        fb.innerHTML = '<b>' + (ok ? T('إجابة صحيحة ✅', 'Correct ✅')
                                   : T('إجابة خاطئة ❌', 'Incorrect ❌')) + '</b>' + esc(q.explain);

        log.push({q: q, ok: ok, picked: opt.text});
        box.querySelector('#nextBtn').disabled = false;
    }

    function finish() {
        const pct = Math.round(score / questions.length * 100);
        let msg;
        if (pct >= 90) msg = T('ممتاز! جاهز للاختبار 🎉', 'Excellent! Ready for the exam 🎉');
        else if (pct >= 70) msg = T('جيد جداً — راجع الأخطاء وكرّر', 'Very good — review your mistakes');
        else if (pct >= 50) msg = T('تحتاج مراجعة إضافية للدرس', 'You need more revision');
        else msg = T('ارجع للدرس واقرأه مرة ثانية قبل الإعادة', 'Re-read the lesson before trying again');

        const wrong = log.filter(l => !l.ok);
        box.innerHTML = `
            <div class="result">
                <div class="score">${score} / ${questions.length}</div>
                <div class="pct">${pct}% — ${msg}</div>
                <button class="btn gold" id="againBtn">${T('إعادة المحاولة', 'Try again')}</button>
                <a class="btn ghost" href="/">${T('الرئيسية', 'Home')}</a>
            </div>
            ${wrong.length ? '<h3 style="color:#0f2d5c">' +
                T('الأسئلة التي أخطأت فيها', 'Questions you got wrong') + '</h3>' : ''}
            <div id="review"></div>`;

        const rv = box.querySelector('#review');
        wrong.forEach(l => {
            const correct = l.q.options.find(o => o.id === l.q.answer);
            const d = document.createElement('div');
            d.className = 'review-item bad';
            d.innerHTML = '<div class="rq">' + esc(l.q.q_en) + '</div>' +
                '<div class="ra">❌ ' + T('إجابتك', 'Your answer') + ': ' + esc(l.picked) + '</div>' +
                '<div class="ra">✅ ' + T('الصحيح', 'Correct') + ': ' + esc(correct.text) + '</div>' +
                '<div class="ra">💡 ' + esc(l.q.explain) + '</div>';
            rv.appendChild(d);
        });

        box.querySelector('#againBtn').addEventListener('click', () => {
            idx = 0; score = 0; log.length = 0;
            questions.forEach(q => q.options.sort(() => Math.random() - 0.5));
            render();
        });

        if (progressKey !== undefined && progressKey !== null) {
            fetch('/api/progress', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({chapter: progressKey, score: score, total: questions.length})
            });
        }
        window.scrollTo({top: 0, behavior: 'smooth'});
    }

    render();
}

function esc(s) {
    return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
