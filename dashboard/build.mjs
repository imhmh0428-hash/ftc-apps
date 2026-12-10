// ftc-apps ダッシュボードを作るスクリプト。
// git の履歴とリポジトリのファイルからデータを集め、template.html に埋め込んで index.html を書き出す。
// 使い方: node dashboard/build.mjs   （外部パッケージ不要・Node 18 以降）
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f) => fs.existsSync(path.join(root, f));

const APPS = ["FocusTimer", "HabitTracker", "FinanceTracker"];
const TEXT = /\.(swift|md|html|yml|yaml|json|pbxproj|mjs|js|ts|tsx|py|css)$|^\.gitignore$/;
// 自動生成されるファイルは行数に数えない
const GENERATED = /(^|\/)package-lock\.json$/;

// ---- ファイル ----
const files = git("ls-files").split("\n").filter(Boolean).filter((f) => !f.startsWith("dashboard/"));
const kindOf = (f) => {
  if (f.endsWith(".swift")) return "swift";
  if (/\.(pbxproj)$/.test(f) || f.endsWith("Contents.json")) return "xcode";
  if (f.endsWith(".html")) return "web";
  if (f.endsWith(".md")) return "doc";
  if (/\.tsx?$/.test(f)) return "ts";
  if (f.endsWith(".py")) return "py";
  if (/\.(yml|yaml|json)$/.test(f) || f.endsWith(".gitignore")) return "ci";
  return "image";
};
const fileInfo = files.map((f) => {
  const text = (TEXT.test(path.basename(f)) || TEXT.test(f)) && !GENERATED.test(f);
  const body = text ? read(f) : "";
  return {
    path: f,
    area: f.includes("/") ? f.split("/")[0] : "(root)",
    kind: kindOf(f),
    bytes: fs.statSync(path.join(root, f)).size,
    lines: text ? body.split("\n").length - (body.endsWith("\n") ? 1 : 0) : 0,
  };
});

// ---- コミット（マージを除く） ----
const log = git("log", "--no-merges", "--date=short", "--format=@@%h%x09%ad%x09%s", "--numstat");
const commits = [];
for (const line of log.split("\n")) {
  if (line.startsWith("@@")) {
    const [hash, date, ...rest] = line.slice(2).split("\t");
    commits.push({ hash, date, subject: rest.join("\t"), add: 0, del: 0, files: [] });
  } else if (line.trim() && commits.length) {
    const [a, d, f] = line.split("\t");
    const c = commits[commits.length - 1];
    if (a !== "-") c.add += +a;
    if (d !== "-") c.del += +d;
    c.files.push(f);
  }
}
const prs = [...git("log", "--format=%s").matchAll(/#(\d+)/g)].map((m) => +m[1]);

// 同じコミットで一緒に変わったファイル同士をつなぐ（大きすぎるコミットは除く）
const live = new Set(files);
const pairs = new Map();
for (const c of commits) {
  const fs_ = [...new Set(c.files)].filter((f) => live.has(f));
  if (fs_.length < 2 || fs_.length > 14) continue;
  for (let i = 0; i < fs_.length; i++)
    for (let j = i + 1; j < fs_.length; j++) {
      const k = [fs_[i], fs_[j]].sort().join("\n");
      pairs.set(k, (pairs.get(k) || 0) + 1);
    }
}
const cochange = [...pairs].map(([k, w]) => [...k.split("\n"), w]);
const touches = {};
for (const c of commits) for (const f of c.files) touches[f] = (touches[f] || 0) + 1;

// ---- アプリ ----
const readme = read("README.md");
const apps = APPS.map((name) => {
  const sec = readme.split(`### ${name}`)[1]?.split(/\n### |\n## /)[0] || "";
  const pbx = read(`${name}/${name}.xcodeproj/project.pbxproj`);
  const img = `lp/img/${name.toLowerCase()}.webp`;
  return {
    name,
    tagline: (sec.split("\n")[0] || "").replace(/^\s*[—-]\s*/, "").trim(),
    summary: (sec.split("\n").find((l, i) => i > 0 && l.trim() && !l.startsWith("-")) || "").trim(),
    features: sec.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2).replace(/`/g, "")),
    bundle: (pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/) || [])[1] || "",
    iphoneOnly: [...pbx.matchAll(/TARGETED_DEVICE_FAMILY = ([^;]+);/g)].every((m) => m[1].trim() === "1"),
    swift: fileInfo.filter((f) => f.path.startsWith(`${name}/`) && f.kind === "swift").map((f) => ({ path: f.path, lines: f.lines })),
    shots: fileInfo.filter((f) => f.path.startsWith(`appstore/screenshots/${name}/`)).length,
    image: exists(img) ? "data:image/webp;base64," + fs.readFileSync(path.join(root, img)).toString("base64") : "",
  };
});

// ---- App Store までの道のり：リポジトリの中で確かめられることだけ ----
const added = (p) => {
  const out = git("log", "--diff-filter=A", "--format=%h%x09%ad", "--date=short", "--", p).trim().split("\n").pop();
  return out ? out.split("\t") : null;
};
const lastTouch = (re, p) => {
  const out = git("log", "-1", "--format=%h%x09%ad", "--date=short", `-G${re}`, "--", ...p).trim();
  return out ? out.split("\t") : null;
};
const pbxs = APPS.map((a) => `${a}/${a}.xcodeproj/project.pbxproj`);
const lp = read("lp/index.html");
const formSet = /NOTIFY_FORM = \{ action: "[^"]+"/.test(lp);
const formLine = lp.split("\n").findIndex((l) => l.includes("const NOTIFY_FORM")) + 1;
const steps = [
  { t: "アプリ3本のコード", ok: apps.every((a) => a.swift.length), ev: added(`${APPS[0]}/${APPS[0]}/ContentView.swift`) },
  { t: "アプリアイコン", ok: APPS.every((a) => exists(`${a}/${a}/Assets.xcassets/AppIcon.appiconset/AppIcon.png`)), ev: added(`${APPS[0]}/${APPS[0]}/Assets.xcassets/AppIcon.appiconset/AppIcon.png`) },
  { t: "iPhone 専用の設定", ok: apps.every((a) => a.iphoneOnly), ev: lastTouch("TARGETED_DEVICE_FAMILY", pbxs) },
  { t: "バンドル ID", ok: apps.every((a) => a.bundle.startsWith("io.github.")), ev: lastTouch("PRODUCT_BUNDLE_IDENTIFIER", pbxs) },
  { t: "申請用スクリーンショット", ok: apps.every((a) => a.shots > 0), ev: added(`appstore/screenshots/${APPS[0]}/01.png`) },
  { t: "App Store の説明文", ok: exists("appstore/metadata.md"), ev: added("appstore/metadata.md") },
  { t: "プライバシーポリシーとサポート", ok: exists("lp/privacy.html") && exists("lp/support.html"), ev: added("lp/privacy.html") },
  { t: "LP を GitHub Pages で公開", ok: exists(".github/workflows/pages.yml"), ev: added(".github/workflows/pages.yml") },
  { t: "お知らせ登録フォームの送信先", ok: formSet, note: formSet ? "" : `lp/index.html:${formLine} の NOTIFY_FORM が空のため、フォームは非表示` },
  { t: "App Store Connect で申請", ok: null, note: "リポジトリの外の作業なので、ここからは確認できません" },
].map((s) => ({ ...s, ev: s.ev ? { hash: s.ev[0], date: s.ev[1] } : null }));

// ---- 残っていること ----
const todo = [];
const grepFiles = files.filter((f) => /^(marketing|lp|appstore)\/.*\.(md|html)$/.test(f) || f === "README.md");
for (const f of grepFiles) {
  read(f).split("\n").forEach((line, i) => {
    if (line.trimStart().startsWith("※")) return;
    for (const m of line.matchAll(/【([^】]+)】/g)) {
      const inner = m[1];
      if (/^画像[：:]/.test(inner)) todo.push({ type: "画像を入れる", file: f, line: i + 1, text: inner.replace(/^画像[：:]/, "") });
      else if (/差し替え/.test(inner)) todo.push({ type: "公開後に差し替え", file: f, line: i + 1, text: line.replace(/^[#\s|]+/, "").slice(0, 60) });
      else if (/例）|書いて|実際|感想/.test(inner)) todo.push({ type: "体験を書く", file: f, line: i + 1, text: inner });
    }
    if (f.endsWith(".md") && /近日公開/.test(line) && !/【/.test(line)) todo.push({ type: "公開後に差し替え", file: f, line: i + 1, text: line.replace(/^[>#\s|*-]+/, "").slice(0, 60) });
  });
}
if (!formSet) todo.unshift({ type: "未設定", file: "lp/index.html", line: formLine, text: "お知らせ登録フォームの送信先（Google フォーム）" });

// ---- 発信 ----
// marketing/ の原稿（README.md 以外の .md）をすべて拾う。
// よく使うものは短い名前で並べ、それ以外は見出し「# <SNS> 投稿（<中身>）」から名前を作る。
const CH = { "x-thread.md": "X スレッド", "sns-posts.md": "X・Instagram", "threads-post.md": "Threads", "tiktok-post.md": "TikTok", "note-article.md": "note", "youtube-script.md": "YouTube" };
const labelOf = (f, body) => {
  if (CH[f]) return CH[f];
  const h = (body.match(/^#\s+(.+)$/m) || [])[1] || f.replace(/\.md$/, "");
  const m = h.match(/^(.+?)\s*投稿?\s*[（(](.+)[）)]\s*$/);
  return m ? `${m[1].trim()}：${m[2].trim()}` : h.trim();
};
const order = (f) => { const i = Object.keys(CH).indexOf(f); return i < 0 ? Infinity : i; };
const marketing = files
  .filter((f) => /^marketing\/[^/]+\.md$/.test(f) && f !== "marketing/README.md")
  .map((p) => path.basename(p))
  .sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  .map((f) => {
    const body = read(`marketing/${f}`);
    return { file: `marketing/${f}`, label: labelOf(f, body), lines: body.split("\n").length, chars: [...body.replace(/\s/g, "")].length, todo: todo.filter((t) => t.file === `marketing/${f}`).length };
  });
const schedule = read("marketing/README.md").split("\n")
  .filter((l) => /^\|\s*\d+\/\d+/.test(l))
  .map((l) => l.split("|").map((s) => s.trim()).filter(Boolean))
  .map(([day, time, sns]) => ({ day, time, sns }));

const data = {
  repo: path.basename(root),
  built: git("log", "-1", "--format=%h%x09%ad", "--date=short").trim().split("\t"),
  files: fileInfo,
  commits: commits.map(({ files: f, ...c }) => ({ ...c, n: f.length })),
  merged: prs.length ? Math.max(...prs) : 0,
  cochange,
  touches,
  apps,
  steps,
  todo,
  marketing,
  schedule,
};

const tpl = fs.readFileSync(path.join(here, "template.html"), "utf8");
const json = JSON.stringify(data).replace(/</g, "\\u003c");
fs.writeFileSync(path.join(here, "index.html"), tpl.replace("__DATA__", () => json));
console.log(`dashboard/index.html を書き出しました（ファイル ${fileInfo.length}、コミット ${commits.length}、残り ${todo.length} 件）`);
