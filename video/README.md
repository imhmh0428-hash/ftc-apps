# 紹介動画（Remotion）

アプリ3本を紹介する15秒の縦長動画（1080×1350、X・Instagram のフィード向け）を、React のコードで作ります。
画像は LP と同じ `lp/img/` のものを使います。

| 場面 | 秒 | 中身 |
|---|---|---|
| 1 | 0–3 | 「本業のあと、90分だけ。」と24時間の帯 |
| 2–4 | 3–12 | FocusTimer・HabitTracker・FinanceTracker の画面と特徴 |
| 5 | 12–15 | 3本並び、「App Store で近日公開」、LP の URL |

## 動かし方（Mac）

```bash
cd video
npm install
npm run studio   # ブラウザでプレビューしながら編集
npm run render   # out/promo.mp4 に書き出し
```

文言や秒数は `src/Promo.tsx` の `APPS` と `SCENE` で変えられます。
App Store で公開したら、最後の場面の「App Store で近日公開」を書き換えてください。

## 字幕をつける（Whisper）

ナレーションを録音したら、Whisper で字幕ファイル（.srt）を作れます。

```bash
pip install -U openai-whisper   # ffmpeg も必要（Mac なら brew install ffmpeg）
whisper narration.m4a --model small --language ja --output_format srt
```

BGM だけの音声に使うと、Whisper は存在しない言葉を出力することがあります。話し声が入った音声に使ってください。
