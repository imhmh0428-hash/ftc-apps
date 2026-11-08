#!/usr/bin/env python3
"""クラウドワークスの公開案件から、Claude と一緒にこなせる案件を探す。

ココナラとランサーズはロボット確認があり自動では読めないため、
レポートに各キーワードの検索リンクを付ける（手で開いて確認する）。

使い方:
    python3 job-finder/find_jobs.py            # 新着だけ表示（前回見た案件は除く）
    python3 job-finder/find_jobs.py --all      # 前回見た案件も含めて表示

結果は job-finder/output/ に Markdown（読む用）と JSON（記録用）で保存される。
応募・メッセージ送信・納品はしない。ログインもしない。公開ページを読むだけ。
"""

import argparse
import datetime as dt
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUTPUT_DIR = HERE / "output"
SEEN_FILE = OUTPUT_DIR / "seen.json"

USER_AGENT = "Mozilla/5.0 (personal job finder; low frequency)"
REQUEST_INTERVAL_SEC = 3  # サイトに負担をかけないよう、1回ごとに待つ

# 探す案件の種類。keywords で検索し、タイトルに title_words のどれかが入っている案件だけ残す
CATEGORIES = {
    "iPhoneアプリ開発": {
        "keywords": ["iOS アプリ", "Swift", "SwiftUI", "iPhoneアプリ"],
        "title_words": ["iOS", "iPhone", "Swift", "アプリ"],
    },
    "ちょっとしたプログラミング": {
        "keywords": ["Python", "GAS", "VBA マクロ", "スクリプト 作成", "自動化 ツール"],
        "title_words": ["Python", "GAS", "VBA", "マクロ", "スクリプト", "自動化", "ツール",
                        "プログラム", "スプレッドシート", "Excel", "エクセル"],
    },
    "文章作成": {
        "keywords": ["記事作成", "ライティング", "文章作成", "リライト"],
        "title_words": ["記事", "ライティング", "文章", "リライト", "ライター", "執筆", "原稿"],
    },
    "動画編集": {
        "keywords": ["動画編集"],
        "title_words": ["動画", "編集", "ショート", "YouTube", "リール"],
    },
    "ネーミング": {
        "keywords": ["ネーミング", "キャッチコピー", "コピーライティング"],
        "title_words": ["ネーミング", "キャッチコピー", "コピー", "名前", "命名", "名称", "スローガン", "社名"],
    },
}
TOP_N_PER_CATEGORY = 10

# Claude と一人でこなすのが難しい・リスクがある案件（タイトル・説明にあれば除外）
EXCLUDE_WORDS = [
    "常駐", "出社", "対面", "電話対応", "テレアポ", "顔出し", "撮影",
    "ポスティング", "営業", "フルタイム", "モニター", "ユーザーテスト", "アンケート",
    "JOBID", "テック事務局", "月100時間", "週5",
]
# 詐欺・勧誘でよく見る言い回し（あれば除外）
SCAM_WORDS = [
    "LINE追加", "LINEで連絡", "公式LINE", "誰でも簡単", "スマホだけで", "高収入",
    "初期費用", "教材費", "登録料", "紹介料",
]

MIN_BUDGET_YEN = 3000  # これ未満の固定報酬案件は除外

JST = dt.timezone(dt.timedelta(hours=9))


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "ja"})
    with urllib.request.urlopen(req, timeout=30) as res:
        body = res.read().decode("utf-8", errors="replace")
    time.sleep(REQUEST_INTERVAL_SEC)
    return body


def strip_tags(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


# ---------- クラウドワークス ----------

def search_crowdworks(keyword):
    query = urllib.parse.urlencode({"search[keywords]": keyword, "order": "new"})
    page = fetch(f"https://crowdworks.jp/public/jobs/search?{query}")
    m = re.search(r'id="vue-container" data="([^"]*)"', page)
    if not m:
        raise RuntimeError("ページの形式が変わったようです")
    data = json.loads(html.unescape(m.group(1)))
    jobs = []
    for item in data["searchResult"]["job_offers"]:
        offer = item["job_offer"]
        payment = item.get("payment", {})
        if "task_payment" in payment:
            continue  # 1件数十円のタスク作業は対象外
        budget_text, budget_max = describe_crowdworks_payment(payment)
        entry = item.get("entry", {}).get("project_entry", {})
        jobs.append({
            "site": "クラウドワークス",
            "id": f"cw-{offer['id']}",
            "url": f"https://crowdworks.jp/public/jobs/{offer['id']}",
            "title": offer["title"],
            "description": offer.get("description_digest") or "",
            "budget": budget_text,
            "budget_max": budget_max,
            "hourly": "hourly_payment" in payment,
            "deadline": offer.get("expired_on") or "",
            "posted": (offer.get("last_released_at") or "")[:10],
            "client": item.get("client", {}).get("username", ""),
            "hire_count": entry.get("project_contract_hope_number"),
        })
    return jobs


def describe_crowdworks_payment(payment):
    if "fixed_price_payment" in payment:
        p = payment["fixed_price_payment"]
        lo, hi = p.get("min_budget"), p.get("max_budget")
        if lo and hi:
            return f"{int(lo):,}〜{int(hi):,}円", hi
        if hi:
            return f"〜{int(hi):,}円", hi
        if lo:
            return f"{int(lo):,}円〜", lo
        return "相談", None
    if "hourly_payment" in payment:
        p = payment["hourly_payment"]
        return f"時給{p.get('min_hourly_wage') or '?'}〜{p.get('max_hourly_wage') or '?'}円", None
    if "fixed_price_writing_payment" in payment:
        p = payment["fixed_price_writing_payment"]
        return f"1記事{int(p.get('article_price') or 0):,}円", None
    return "不明", None


# ---------- 手動で見るサイト ----------

def manual_search_links(keyword):
    q = urllib.parse.quote(keyword)
    return [
        ("ココナラ", f"https://coconala.com/requests?keyword={q}"),
        ("ランサーズ", f"https://www.lancers.jp/work/search?keyword={q}"),
    ]


# ---------- 絞り込み ----------

def reject_reason(job, title_words, today):
    if job["deadline"] and job["deadline"] < today.isoformat():
        return "募集が終わっている"
    if not any(w.lower() in job["title"].lower() for w in title_words):
        return "タイトルが探している種類と違う"
    text = job["title"] + " " + job["description"]
    for w in SCAM_WORDS:
        if w in text:
            return f"勧誘・詐欺の疑い（{w}）"
    for w in EXCLUDE_WORDS:
        if w in text:
            return f"一人では難しい（{w}）"
    if job["budget_max"] is not None and job["budget_max"] < MIN_BUDGET_YEN:
        return f"予算が低い（{job['budget']}）"
    return None


def score(job):
    """大きいほどおすすめ。予算が高い・新しい案件を上にする。"""
    points = min(job["budget_max"] or 10000, 100000) / 10000
    if job["posted"]:
        try:
            age = (dt.datetime.now(JST).date() - dt.date.fromisoformat(job["posted"])).days
            points += max(0, 3 - age)
        except ValueError:
            pass
    return points


def load_seen():
    try:
        return set(json.loads(SEEN_FILE.read_text(encoding="utf-8")))
    except (FileNotFoundError, json.JSONDecodeError):
        return set()


def write_report(found, rejected_count, errors, now):
    lines = [f"# 案件リスト（{now:%Y-%m-%d %H:%M}）", ""]
    total = sum(len(v) for v in found.values())
    lines.append(f"おすすめ案件: **{total}件**（種類ごとに上位{TOP_N_PER_CATEGORY}件。条件に合わず除外: {rejected_count}件）")
    lines.append("")
    lines.append("気になる案件があれば、番号を Claude に伝えてください。応募文の下書きを作ります。")
    lines.append("")
    n = 0
    for category, jobs in found.items():
        lines.append(f"## {category}（{len(jobs)}件）")
        lines.append("")
        if not jobs:
            lines.append("新しい案件はありませんでした。")
            lines.append("")
        for job in jobs:
            n += 1
            job["number"] = n
            meta = [job["site"], f"予算 {job['budget']}"]
            if job["deadline"]:
                meta.append(f"締切 {job['deadline']}")
            if job["hourly"]:
                meta.append("時給制（継続案件の可能性）")
            lines.append(f"### {n}. [{job['title']}]({job['url']})")
            lines.append("")
            lines.append(" / ".join(meta))
            lines.append("")
            if job["description"]:
                digest = re.sub(r"\s+", " ", job["description"]).strip()
                lines.append(f"> {digest[:150]}…")
                lines.append("")
    if errors:
        lines.append("## 取得できなかった検索")
        lines.append("")
        lines.extend(f"- {e}" for e in errors)
        lines.append("")
    lines.append("## ココナラ・ランサーズ（手で開いて確認）")
    lines.append("")
    lines.append("この2つはロボット確認があるため自動では読めません。気になるリンクを開いて確認してください。")
    lines.append("")
    for category, conf in CATEGORIES.items():
        links = []
        for keyword in conf["keywords"]:
            links += [f"[{site}「{keyword}」]({url})" for site, url in manual_search_links(keyword)]
        lines.append(f"- **{category}**: " + " / ".join(links))
    lines.append("")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--all", action="store_true", help="前回見た案件も表示する")
    args = parser.parse_args()

    today = dt.datetime.now(JST).date()
    seen = set() if args.all else load_seen()
    found, errors, rejected = {}, [], 0
    picked = set()

    for category, conf in CATEGORIES.items():
        found[category] = []
        for keyword in conf["keywords"]:
            print(f"検索中: クラウドワークス「{keyword}」", file=sys.stderr)
            try:
                jobs = search_crowdworks(keyword)
            except Exception as e:  # 1つ失敗しても残りは続ける
                errors.append(f"クラウドワークス「{keyword}」: {e}")
                continue
            for job in jobs:
                # 同じ依頼者が同じタイトルで何度も出している案件は1件にまとめる
                dup_key = (job["client"], job["title"])
                if job["id"] in picked or job["id"] in seen or dup_key in picked:
                    continue
                picked.update([job["id"], dup_key])
                if reject_reason(job, conf["title_words"], today):
                    rejected += 1
                    continue
                job["keyword"] = keyword
                found[category].append(job)
        found[category].sort(key=score, reverse=True)
        found[category] = found[category][:TOP_N_PER_CATEGORY]

    now = dt.datetime.now(JST)
    OUTPUT_DIR.mkdir(exist_ok=True)
    report = write_report(found, rejected, errors, now)
    report_path = OUTPUT_DIR / f"jobs-{now:%Y%m%d-%H%M}.md"
    report_path.write_text(report, encoding="utf-8")
    (OUTPUT_DIR / "latest.json").write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
    shown = {job["id"] for jobs in found.values() for job in jobs}
    SEEN_FILE.write_text(json.dumps(sorted(load_seen() | shown), ensure_ascii=False), encoding="utf-8")

    print(f"保存しました: {report_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
