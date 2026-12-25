# -*- coding: utf-8 -*-
"""
CPIT 110 - Problem Solving and Programming
منصة تعليمية تفاعلية لمراجعة شباتر المقرر والتدرب على الاختبار

التشغيل:
    py app.py
ثم افتح المتصفح على:  http://127.0.0.1:5000
"""

import json
import os
import random
import webbrowser
from threading import Timer

from flask import Flask, jsonify, render_template, request

from data.content import CHAPTERS
from data.questions import QUESTIONS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROGRESS_FILE = os.path.join(BASE_DIR, "progress.json")

app = Flask(__name__)


# ---------------------------------------------------------------- التقدّم
def load_progress():
    """قراءة ملف التقدّم. لو ما كان موجود نرجّع قاموس فاضي."""
    if not os.path.exists(PROGRESS_FILE):
        return {}
    try:
        with open(PROGRESS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except (ValueError, OSError):
        return {}


def save_progress(data):
    """حفظ ملف التقدّم على القرص."""
    with open(PROGRESS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def chapter_questions(chapter_id):
    """كل أسئلة شابتر معيّن."""
    return [q for q in QUESTIONS if q["chapter"] == chapter_id]


def get_chapter(chapter_id):
    for ch in CHAPTERS:
        if ch["id"] == chapter_id:
            return ch
    return None


# ---------------------------------------------------------------- الصفحات
@app.route("/")
def home():
    progress = load_progress()
    stats = []
    for ch in CHAPTERS:
        qs = chapter_questions(ch["id"])
        rec = progress.get(str(ch["id"]), {})
        stats.append({
            "chapter": ch,
            "total": len(qs),
            "best": rec.get("best", 0),
            "attempts": rec.get("attempts", 0),
        })
    total_q = len(QUESTIONS)
    return render_template("index.html", stats=stats, total_q=total_q,
                           chapters=CHAPTERS, page="home")


@app.route("/chapter/<int:chapter_id>")
def chapter(chapter_id):
    ch = get_chapter(chapter_id)
    if ch is None:
        return "الشابتر غير موجود", 404
    qs = chapter_questions(chapter_id)
    progress = load_progress().get(str(chapter_id), {})
    return render_template("chapter.html", ch=ch, questions=qs,
                           chapters=CHAPTERS, progress=progress,
                           page="chapter")


@app.route("/exam")
def exam():
    return render_template("exam.html", chapters=CHAPTERS,
                           total_q=len(QUESTIONS), page="exam")


@app.route("/lab")
def lab():
    """المختبر التفاعلي: أدوات تجريب (عمليات، format، range، منطق)."""
    return render_template("lab.html", chapters=CHAPTERS, page="lab")


# ---------------------------------------------------------------- واجهة API
@app.route("/api/questions/<int:chapter_id>")
def api_questions(chapter_id):
    """أسئلة شابتر، مع خلط الخيارات."""
    qs = [dict(q) for q in chapter_questions(chapter_id)]
    for q in qs:
        q["options"] = random.sample(q["options"], len(q["options"]))
    return jsonify(qs)


@app.route("/api/exam")
def api_exam():
    """اختبار شامل: أسئلة عشوائية من كل الشباتر."""
    count = int(request.args.get("count", 25))
    chapters = request.args.get("chapters", "")
    pool = QUESTIONS
    if chapters:
        wanted = {int(c) for c in chapters.split(",") if c.strip().isdigit()}
        pool = [q for q in QUESTIONS if q["chapter"] in wanted]
    count = min(count, len(pool))
    picked = [dict(q) for q in random.sample(pool, count)]
    for q in picked:
        q["options"] = random.sample(q["options"], len(q["options"]))
    return jsonify(picked)


@app.route("/api/progress", methods=["GET", "POST"])
def api_progress():
    if request.method == "GET":
        return jsonify(load_progress())

    payload = request.get_json(silent=True) or {}
    key = str(payload.get("chapter", "exam"))
    score = int(payload.get("score", 0))
    total = int(payload.get("total", 0))

    data = load_progress()
    rec = data.get(key, {"best": 0, "attempts": 0, "last": 0, "total": total})
    rec["attempts"] = rec.get("attempts", 0) + 1
    rec["last"] = score
    rec["total"] = total
    if score > rec.get("best", 0):
        rec["best"] = score
    data[key] = rec
    save_progress(data)
    return jsonify(data)


@app.route("/api/reset", methods=["POST"])
def api_reset():
    save_progress({})
    return jsonify({"ok": True})


@app.route("/api/run", methods=["POST"])
def api_run():
    """
    مختبر بايثون: ينفّذ تعبير بسيط ويرجّع الناتج.
    للاستخدام المحلي فقط — ويقتصر على تعبير واحد بدون استيراد مكتبات.
    """
    payload = request.get_json(silent=True) or {}
    expr = (payload.get("expr") or "").strip()
    if not expr or len(expr) > 200:
        return jsonify({"ok": False, "error": "اكتب تعبيراً قصيراً."})
    banned = ("import", "open", "__", "exec", "eval", "os.", "sys.")
    if any(b in expr for b in banned):
        return jsonify({"ok": False, "error": "هذا التعبير غير مسموح هنا."})
    safe = {"__builtins__": {}}
    allowed = {
        "abs": abs, "max": max, "min": min, "pow": pow, "round": round,
        "int": int, "float": float, "str": str, "bool": bool,
        "len": len, "format": format, "range": lambda *a: list(range(*a)),
    }
    try:
        result = eval(expr, safe, allowed)  # noqa: S307 - محلي ومقيّد
        return jsonify({"ok": True, "result": repr(result),
                        "type": type(result).__name__})
    except Exception as err:                # noqa: BLE001
        return jsonify({"ok": False, "error": f"{type(err).__name__}: {err}"})


def open_browser():
    webbrowser.open_new("http://127.0.0.1:5000/")


if __name__ == "__main__":
    print("=" * 56)
    print("  CPIT 110 - منصة المراجعة التفاعلية")
    print("  افتح المتصفح على:  http://127.0.0.1:5000")
    print("  لإيقاف البرنامج اضغط CTRL + C")
    print("=" * 56)
    if not os.environ.get("WERKZEUG_RUN_MAIN"):
        Timer(1.2, open_browser).start()
    app.run(debug=True, port=5000)
