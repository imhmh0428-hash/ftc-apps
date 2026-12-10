# Instagram 投稿（紹介動画・平日の夜の使い方・FocusTimer の改善）

LP: https://imhmh0428-hash.github.io/ftc-apps/?src=ig
キャプション内のURLは押せないので、「プロフィールのリンクから」と案内します（プロフィールには `?src=ig` のURL）。App Store 公開前の言い方です。

---

## I-1 紹介動画（フィードの動画投稿）　動画：video/out/promo.mp4（15秒、縦4:5）

> 本業のあと、90分だけ。
>
> 会社員をしながら副業を続けるために、自分用につくったiPhoneアプリ3本を15秒にまとめました。
>
> ⏱ FocusTimer　90分だけ測るタイマー
> ✅ HabitTracker　7日分が見える習慣チェック
> 💴 FinanceTracker　本業と副業を分ける家計簿
>
> 3本ともログイン不要、データはiPhoneの中だけです。
> App Storeで近日公開。詳しくはプロフィールのリンクから。
>
> #副業 #会社員の副業 #時間術 #習慣化 #個人開発 #iPhoneアプリ

## I-2 平日の夜の使い方（カルーセル3枚）　画像：① FocusTimer/screenshots/02_running.png　② HabitTracker/screenshots/02_checked.png　③ FinanceTracker/screenshots/01_summary.png

> 平日の夜、3本のアプリをこう使っています。
>
> 21:00　⏱ FocusTimer
> スタートを押して90分。円が一周したら今日はおしまい。だらだら続けないのがコツです。
>
> 22:30　✅ HabitTracker
> 続けたいことをタップでチェック。直近7日間がドットで並ぶので、空いた日がひと目で分かります。
>
> 22:35　💴 FinanceTracker
> 今日の副業の収支を記録。今月の合計が本業と副業で分かれて出ます。
>
> 3本合わせても、90分と数分だけ。
> 平日の夜が消えていく人の参考になればうれしいです。
>
> App Storeで近日公開。詳しくはプロフィールのリンクから。
>
> #副業 #副業初心者 #会社員の副業 #時間術 #習慣化 #家計簿アプリ #iPhoneアプリ

## I-3 FocusTimer を直した話（カルーセル2枚）　画像：① FocusTimer/screenshots/01_idle.png　② FocusTimer/screenshots/02_running.png

> FocusTimerを少し直しました。
>
> 90分の途中でアプリを閉じても、時間はそのまま進みます。
> 90分たったら通知でお知らせします。
>
> 調べものをしたり、ほかのアプリで作業したりしていても、終わりの時間を忘れません。
> 「90分で切る」を守りやすくなりました。
>
> 自分で使いながら、気になったところを直しています。
> App Storeで近日公開。詳しくはプロフィールのリンクから。
>
> #個人開発 #SwiftUI #iPhoneアプリ #副業 #時間術

---

## 投稿のしかた
1. 1日1本、21時前後に投稿する。順番は I-1 → I-2 → I-3 がおすすめ。
2. I-1 の動画は `video/` で `npm run render` を実行すると `video/out/promo.mp4` に書き出されます。縦4:5なのでフィードの動画投稿向き。リール（縦9:16）で出すと上下に余白が出ます。
3. I-2 の時刻（21:00・22:30・22:35）は `x-thread.md` と同じ時間割です。実際の使い方と違えば直してください。
4. I-2 の FinanceTracker の画面に出ている金額は例の数字です。そのまま使うか、実際の画面に差し替えてください。
5. I-3 の通知は、iPhone で FocusTimer の通知を許可した場合だけ届きます。
6. App Store で公開したら、各投稿の「App Storeで近日公開」を書き換えてください。
