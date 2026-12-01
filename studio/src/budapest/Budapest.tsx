import React, { useEffect, useState } from "react";
import { AbsoluteFill, Easing, Sequence, continueRender, delayRender, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { AirportScene, BalconyScene, DriveCity, DriveHighway, GoldCaseScene, GreyCaseScene, HotelBad, HotelGood, Tex } from "./scenes";

export const BUDAPEST_DURATION = 1110; // 37s @30fps
export const S = {
  airport: [0, 150],
  drive: [150, 420],
  cases: [420, 570],
  arrive: [570, 810],
  balcony: [810, 1110],
} as const;

const W = 1080;
const H = 1920;
const HALF = 960;
const CREAM = "#fbf4e8";
const GOLD = "#e8c690";
const HE_DISPLAY = '"Frank Ruhl Libre", serif';
const HE_BODY = '"Heebo", sans-serif';
const LATIN = '"Bodoni Moda", serif';
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const shadow = "0 3px 24px rgba(0,0,0,0.75), 0 1px 3px rgba(0,0,0,0.6)";

const FONTS: [string, string, string][] = [
  ["Frank Ruhl Libre", "frankruhllibre-500-hebrew.woff2", "500"],
  ["Frank Ruhl Libre", "frankruhllibre-500-latin.woff2", "500"],
  ["Heebo", "heebo-300-hebrew.woff2", "300"],
  ["Heebo", "heebo-300-latin.woff2", "300"],
  ["Bodoni Moda", "bodonimoda-500-latin.woff2", "500"],
  ["IBM Plex Mono", "ibmplexmono-500-latin.woff2", "500"],
];

const useTex = () => {
  const [h] = useState(() => delayRender("budapest assets"));
  const [tex, setTex] = useState<Tex | null>(null);
  useEffect(() => {
    (async () => {
      await Promise.all(
        FONTS.map(async ([fam, file, weight]) => {
          const ff = new FontFace(fam, `url(${staticFile(`fonts/${file}`)})`, { weight });
          await ff.load();
          document.fonts.add(ff);
        }),
      );
      const load = (src: string) =>
        new Promise<THREE.Texture>((res, rej) =>
          new THREE.TextureLoader().load(
            src,
            (t) => {
              t.colorSpace = THREE.SRGBColorSpace;
              t.anisotropy = 8;
              res(t);
            },
            undefined,
            rej,
          ),
        );
      const [naor, wink, bud, budTall] = await Promise.all([
        load(staticFile("bp/naor-cut.png")),
        load(staticFile("bp/naor-wink.png")),
        load(staticFile("bp/bud-card.webp")),
        load(staticFile("bp/bud-tall.webp")),
      ]);
      setTex({ naor, wink, bud, budTall });
      continueRender(h);
    })();
  }, [h]);
  return tex;
};

/* ---------- overlay pieces ---------- */
const Line: React.FC<{ text: string; from: number; to: number; size?: number; font?: string; color?: string; style?: React.CSSProperties }> = ({
  text,
  from,
  to,
  size = 62,
  font = HE_DISPLAY,
  color = CREAM,
  style,
}) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const out = interpolate(f, [to - 10, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (f < from - 2 || f > to + 2) return null;
  return (
    <div style={{ direction: "rtl", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 0.26em", fontFamily: font, fontSize: size, color, textShadow: shadow, lineHeight: 1.25, ...style }}>
      {words.map((w, i) => {
        const p = interpolate(f, [from + i * 3, from + i * 3 + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
        return (
          <span key={i} style={{ display: "inline-block", opacity: p * (1 - out), translate: `0 ${(1 - p) * 22}px`, filter: `blur(${(1 - p) * 10 + out * 8}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

const Caption: React.FC<{ y: number; children: React.ReactNode }> = ({ y, children }) => (
  <div style={{ position: "absolute", left: 60, right: 60, top: y, textAlign: "center" }}>{children}</div>
);

const Chip: React.FC<{ text: string; good: boolean; from: number; top: number }> = ({ text, good, from, top }) => {
  const f = useCurrentFrame();
  if (f > S.arrive[1]) return null;
  const p = interpolate(f, [from, from + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.34, 1.56, 0.64, 1) }) * interpolate(f, [S.arrive[1] - 10, S.arrive[1]], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top,
        right: 40,
        direction: "rtl",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 26px",
        borderRadius: 999,
        background: good ? "rgba(16,13,10,0.72)" : "rgba(40,42,46,0.78)",
        border: `2px solid ${good ? GOLD : "#ff5a4f"}`,
        color: CREAM,
        fontFamily: HE_BODY,
        fontSize: 38,
        opacity: p,
        scale: `${0.8 + 0.2 * p}`,
        boxShadow: good ? "0 0 30px rgba(232,198,144,0.35)" : "none",
      }}
    >
      <span style={{ fontSize: 34, color: good ? GOLD : "#ff6d63" }}>{good ? "✓" : "✕"}</span>
      {text}
    </div>
  );
};

const Tag: React.FC<{ text: string; good: boolean; top: number }> = ({ text, good, top }) => (
  <div
    style={{
      position: "absolute",
      top,
      left: 40,
      padding: "8px 20px",
      borderRadius: 10,
      background: good ? "linear-gradient(135deg,#e8c690,#b07a45)" : "rgba(60,62,66,0.85)",
      color: good ? "#1b140c" : "#e7e7e7",
      fontFamily: good ? LATIN : HE_BODY,
      fontSize: good ? 26 : 30,
      letterSpacing: good ? 4 : 0,
      direction: good ? "ltr" : "rtl",
    }}
  >
    {text}
  </div>
);

const PhoneCompare: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame();
  if (f > S.arrive[1]) return null;
  const p = interpolate(f, [from, from + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) * interpolate(f, [S.arrive[1] - 10, S.arrive[1]], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const card = (label: string, img: string | null, good: boolean) => (
    <div style={{ width: 230, borderRadius: 18, overflow: "hidden", background: "#111", border: `2px solid ${good ? "#7ad37a" : "#ff5a4f"}` }}>
      <div style={{ height: 160, background: img ? `url(${img}) center/cover` : "linear-gradient(#8d9196,#5f6368)", filter: good ? "saturate(1.3) brightness(1.08)" : "grayscale(0.6)", position: "relative" }}>
        {!img && <div style={{ position: "absolute", inset: 30, background: "repeating-linear-gradient(0deg,#9a9da1 0 18px,#6f7377 18px 22px)", opacity: 0.8 }} />}
      </div>
      <div style={{ direction: "rtl", textAlign: "center", fontFamily: HE_BODY, fontSize: 30, color: "#fff", padding: "8px 0" }}>{label}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", top: HALF + 520, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 24, direction: "rtl", opacity: p, translate: `0 ${(1 - p) * 40}px` }}>
      {card("בתמונות", staticFile("bp/bud-tall.webp"), true)}
      {card("במציאות", null, false)}
    </div>
  );
};

const Divider: React.FC<{ from: number; to: number }> = ({ from, to }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [from, from + 14, to - 10, to], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <div style={{ position: "absolute", top: HALF - 3, left: 0, width: W * p, height: 6, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`, boxShadow: "0 0 20px rgba(232,198,144,0.7)" }} />;
};

const Flash: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at - 6, at, at + 10], [0, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (o <= 0) return null;
  return <AbsoluteFill style={{ background: "radial-gradient(circle, rgba(255,240,210,1), rgba(232,198,144,0.4) 50%, rgba(0,0,0,0) 80%)", opacity: o }} />;
};

const Grain = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "overlay" }}>
      <svg width="100%" height="100%">
        <filter id="g2">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(random(`g${f}`) * 999)} />
        </filter>
        <rect width="100%" height="100%" filter="url(#g2)" />
      </svg>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [from, from + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const shine = interpolate(f, [from + 30, from + 70], [-120, 220], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 170, background: `linear-gradient(to top, rgba(12,9,7,${0.85 * p}) 0%, rgba(12,9,7,${0.5 * p}) 30%, rgba(0,0,0,0) 55%)` }}>
      <div style={{ opacity: p, translate: `0 ${(1 - p) * 30}px`, textAlign: "center" }}>
        <div style={{ fontFamily: LATIN, fontSize: 70, letterSpacing: 9, color: CREAM, whiteSpace: "nowrap", textShadow: shadow }}>NAOR ROYAL TOURS</div>
        <div style={{ width: 320 * p, height: 2, margin: "22px auto", background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
        <div style={{ direction: "rtl", fontFamily: HE_DISPLAY, fontSize: 50, color: GOLD, textShadow: shadow }}>מלון במקום הנכון. חופשה במקום אחר.</div>
        <div style={{ marginTop: 34, display: "inline-flex", alignItems: "center", gap: 20, padding: "22px 42px", borderRadius: 999, border: `2px solid ${GOLD}`, background: "rgba(16,13,10,0.6)", position: "relative", overflow: "hidden" }}>
          <svg width="48" height="48" viewBox="0 0 32 32">
            <path
              fill="#25d366"
              d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.7l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9C5 9.9 10 5.1 16 5.1s11 4.8 11 10.7-4.9 10.6-11 10.6zm6-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a9 9 0 0 1-4.5-3.9c-.3-.6.3-.5 1-1.8.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.1-1.2 2.8 1.2 3.2 1.4 3.5 2.4 3.6 5.8 5c2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5s.3-1.3.2-1.5-.2-.2-.5-.4z"
            />
          </svg>
          <span style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: 46, color: CREAM, letterSpacing: 2 }}>053-623-3816</span>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(100deg, transparent 35%, rgba(255,240,210,0.35) 50%, transparent 65%)", translate: `${shine}% 0` }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- the film ---------- */
const half = (top: boolean): React.CSSProperties => ({ position: "absolute", left: 0, top: top ? 0 : HALF, width: W, height: HALF, overflow: "hidden" });

export const Budapest = () => {
  const tex = useTex();
  if (!tex) return <AbsoluteFill style={{ background: "#0d0a08" }} />;
  return (
    <AbsoluteFill style={{ background: "#0d0a08" }}>
      {/* 1 · airport */}
      <Sequence from={S.airport[0]} durationInFrames={S.airport[1] - S.airport[0] + 6} name="Airport">
        <AirportScene tex={tex} w={W} h={H} />
      </Sequence>

      {/* 2 · the drive: Naor into the center (top) vs the other traveler on the highway (bottom) */}
      <Sequence from={S.drive[0]} durationInFrames={S.drive[1] - S.drive[0] + 6} name="Drive">
        <div style={half(true)}>
          <DriveCity tex={tex} w={W} h={HALF} />
        </div>
        <div style={half(false)}>
          <DriveHighway w={W} h={HALF} />
        </div>
      </Sequence>

      {/* 3 · suitcases */}
      <Sequence from={S.cases[0]} durationInFrames={S.cases[1] - S.cases[0] + 6} name="Suitcases">
        <div style={half(true)}>
          <GoldCaseScene tex={tex} w={W} h={HALF} />
        </div>
        <div style={half(false)}>
          <GreyCaseScene w={W} h={HALF} />
        </div>
      </Sequence>

      {/* 4 · arrival */}
      <Sequence from={S.arrive[0]} durationInFrames={S.arrive[1] - S.arrive[0] + 6} name="Arrival">
        <div style={half(true)}>
          <HotelGood tex={tex} w={W} h={HALF} />
        </div>
        <div style={half(false)}>
          <HotelBad w={W} h={HALF} />
        </div>
      </Sequence>

      {/* 5 · balcony */}
      <Sequence from={S.balcony[0]} name="Balcony">
        <BalconyScene tex={tex} w={W} h={H} />
      </Sequence>

      {/* overlays */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(8,6,4,0.55) 100%)" }} />
      <Divider from={S.drive[0]} to={S.arrive[1]} />
      <SplitLabels />

      <Caption y={1420}>
        <Line text="אותה טיסה. אותו יעד." from={20} to={145} size={78} />
      </Caption>
      <Caption y={760}>
        <Line text="שתי חופשות שונות לגמרי." from={160} to={262} size={54} />
      </Caption>
      <Caption y={760}>
        <Line text="הוא הזמין לבד באינטרנט. אני בדקתי כל מטר." from={268} to={415} size={48} />
      </Caption>
      <Caption y={760}>
        <Line text="ישר ללב העיר." from={430} to={565} size={56} />
      </Caption>
      <Caption y={760}>
        <Line text="והוא? עוד בדרך. והמלון לא כמו בתמונות." from={590} to={805} size={48} />
      </Caption>
      <Caption y={260}>
        <Line text="אצלי כל לקוח מקבל בדיוק את מה שהייתי בוחר לעצמי." from={830} to={985} size={52} />
      </Caption>

      <Chip text="מלון במרכז העיר" good from={190} top={40} />
      <Chip text="מלון 50 דק׳ מהמרכז" good={false} from={205} top={HALF + 40} />
      <PhoneCompare from={700} />

      <Flash at={S.drive[0]} />
      <Flash at={S.cases[0]} />
      <Flash at={S.arrive[0]} />
      <Flash at={S.balcony[0]} />
      <EndCard from={990} />
      <Grain />
      <FadeInOut />
    </AbsoluteFill>
  );
};

const SplitLabels = () => {
  const f = useCurrentFrame();
  if (f < S.drive[0] || f > S.arrive[1]) return null;
  const o = interpolate(f, [S.drive[0], S.drive[0] + 15, S.arrive[1] - 10, S.arrive[1]], [0, 1, 1, 0]);
  return (
    <div style={{ opacity: o }}>
      <Tag text="NAOR ROYAL TOURS" good top={HALF - 80} />
      <Tag text="הזמנה לבד באינטרנט" good={false} top={HALF + 30 + 80} />
    </div>
  );
};

const FadeInOut = () => {
  const f = useCurrentFrame();
  const o = Math.max(interpolate(f, [0, 14], [1, 0], { extrapolateRight: "clamp" }), interpolate(f, [BUDAPEST_DURATION - 16, BUDAPEST_DURATION], [0, 1], { extrapolateLeft: "clamp" }));
  return <AbsoluteFill style={{ background: "#0d0a08", opacity: o }} />;
};
