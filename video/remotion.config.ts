import { Config } from "@remotion/cli/config";

// 画像は LP と同じものを使う（lp/img/）
Config.setPublicDir("../lp/img");
Config.setVideoImageFormat("jpeg");
// Chrome を自分で指定したいときだけ使う（指定しなければ Remotion が自動で用意する）
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
