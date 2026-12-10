import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// LP（lp/index.html）と同じ色
const C = { paper: "#EEF1EC", ink: "#18201C", muted: "#5A6760", line: "#C9D1CA", green: "#0E8A68", yellow: "#E8B53A", night: "#121715" };
const FONT = '"Hiragino Sans", "Zen Kaku Gothic New", "Noto Sans JP", "IPAPGothic", sans-serif';

const SCENE = 90; // 1場面 3秒（30fps）
const APPS = [
  { name: "FocusTimer", img: "focustimer.webp", tagline: "平日90分だけ、守る。", points: ["90分のカウントダウン", "閉じても時間が進む", "達成した日を連続記録"] },
  { name: "HabitTracker", img: "habittracker.webp", tagline: "つづく、を可視化する", points: ["タップで今日をチェック", "直近7日をドットで表示", "連続日数を表示"] },
  { name: "FinanceTracker", img: "financetracker.webp", tagline: "本業と副業、分けて見える", points: ["収入・支出を本業／副業で記録", "今月の合計を自動で計算", "データは端末の中だけ"] },
];
export const PROMO_FRAMES = SCENE * (APPS.length + 2);

const useIn = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 200 } });
};

// 場面の終わり 8 フレームでふわっと消す
const Fade = ({ children }: { children: React.ReactNode }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [SCENE - 8, SCENE], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

const Intro = () => {
  const q = useIn(0), a = useIn(22), b = useIn(34), bar = useIn(48);
  return (
    <Fade>
      <AbsoluteFill style={{ background: C.night, color: "#fff", fontFamily: FONT, padding: 96, justifyContent: "center" }}>
        <div style={{ fontSize: 50, color: "#AEB8B2", opacity: q, transform: `translateY(${(1 - q) * 20}px)` }}>平日の夜、消えてない？</div>
        <div style={{ fontSize: 116, fontWeight: 800, lineHeight: 1.15, marginTop: 40 }}>
          <div style={{ opacity: a, transform: `translateY(${(1 - a) * 40}px)` }}>本業のあと、</div>
          <div style={{ color: C.green, opacity: b, transform: `translateY(${(1 - b) * 40}px)` }}>90分だけ。</div>
        </div>
        {/* 24時間の帯。最後の 90 分だけ緑で伸びる */}
        <div style={{ marginTop: 90, opacity: bar }}>
          <div style={{ position: "relative", height: 46, borderRadius: 8, background: "#26302B", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: "37.5%", width: "37.5%", top: 0, bottom: 0, background: "#3A4640" }} />
            <div style={{ position: "absolute", left: "87.5%", width: `${6.25 * bar}%`, top: 0, bottom: 0, background: C.green }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "#AEB8B2", marginTop: 14 }}>
            <span>0時</span><span>本業 9–18時</span><span>21時</span><span>24時</span>
          </div>
        </div>
      </AbsoluteFill>
    </Fade>
  );
};

const AppScene = ({ app, i }: { app: (typeof APPS)[number]; i: number }) => {
  const phone = useIn(0), title = useIn(10);
  return (
    <Fade>
      <AbsoluteFill style={{ background: C.paper, color: C.ink, fontFamily: FONT, flexDirection: "row", alignItems: "center", padding: "0 70px", gap: 56 }}>
        <div style={{ width: 430, flex: "none", borderRadius: 64, overflow: "hidden", border: `10px solid ${C.ink}`, boxShadow: "0 30px 60px rgba(24,32,28,.25)", transform: `translateX(${(1 - phone) * -160}px) rotate(${(1 - phone) * -4}deg)`, opacity: phone }}>
          <Img src={staticFile(app.img)} style={{ width: "100%", display: "block" }} />
        </div>
        <div style={{ opacity: title, transform: `translateY(${(1 - title) * 30}px)` }}>
          <div style={{ fontSize: 34, color: C.green, fontWeight: 700 }}>{`${i + 1} / ${APPS.length}`}</div>
          <div style={{ fontSize: 58, fontWeight: 800, marginTop: 10 }}>{app.name}</div>
          <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.3, marginTop: 18, textWrap: "balance" }}>{app.tagline}</div>
          <div style={{ marginTop: 36, display: "grid", gap: 16 }}>
            {app.points.map((p, k) => {
              const s = useIn(24 + k * 8);
              return (
                <div key={p} style={{ fontSize: 32, color: C.muted, display: "flex", gap: 14, alignItems: "center", opacity: s, transform: `translateX(${(1 - s) * 30}px)` }}>
                  <span style={{ width: 14, height: 14, borderRadius: 7, background: C.green, flex: "none" }} />{p}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </Fade>
  );
};

const Outro = () => {
  const head = useIn(0), cta = useIn(30);
  return (
    <AbsoluteFill style={{ background: C.night, color: "#fff", fontFamily: FONT, alignItems: "center", justifyContent: "center", textAlign: "center", padding: 70 }}>
      <div style={{ display: "flex", gap: 30, marginBottom: 70 }}>
        {APPS.map((a, k) => {
          const s = useIn(k * 6);
          return (
            <div key={a.name} style={{ width: 270, borderRadius: 40, overflow: "hidden", border: "6px solid #3A4640", opacity: s, transform: `translateY(${(1 - s) * 60}px)` }}>
              <Img src={staticFile(a.img)} style={{ width: "100%", display: "block" }} />
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.3, opacity: head }}>副業を続けるための<br />iPhone アプリ3本</div>
      <div style={{ marginTop: 44, opacity: cta, transform: `scale(${0.9 + cta * 0.1})` }}>
        <div style={{ display: "inline-block", background: C.yellow, color: C.ink, fontSize: 40, fontWeight: 800, padding: "18px 44px", borderRadius: 999 }}>App Store で近日公開</div>
        <div style={{ fontSize: 30, color: "#AEB8B2", marginTop: 26 }}>imhmh0428-hash.github.io/ftc-apps</div>
      </div>
    </AbsoluteFill>
  );
};

export const Promo = () => (
  <AbsoluteFill style={{ background: C.night }}>
    <Sequence durationInFrames={SCENE}><Intro /></Sequence>
    {APPS.map((app, i) => (
      <Sequence key={app.name} from={SCENE * (i + 1)} durationInFrames={SCENE}><AppScene app={app} i={i} /></Sequence>
    ))}
    <Sequence from={SCENE * (APPS.length + 1)}><Outro /></Sequence>
  </AbsoluteFill>
);
