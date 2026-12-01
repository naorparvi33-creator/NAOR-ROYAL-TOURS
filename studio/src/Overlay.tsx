import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";

const HE_DISPLAY = '"Frank Ruhl Libre", serif';
const HE_BODY = '"Heebo", sans-serif';
const LATIN = '"Bodoni Moda", serif';
const CREAM = "#f4ece0";
const GOLD = "#e8c690";

const ease = Easing.bezier(0.16, 1, 0.3, 1);

/** Words rise out of a soft blur one after another, then leave together. */
const Reveal: React.FC<{
  text: string;
  start: number;
  end: number;
  style?: React.CSSProperties;
  stagger?: number;
  rtl?: boolean;
}> = ({ text, start, end, style, stagger = 4, rtl = true }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const out = interpolate(f, [end - 14, end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  return (
    <div style={{ direction: rtl ? "rtl" : "ltr", display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "0 0.28em", ...style }}>
      {words.map((w, i) => {
        const p = interpolate(f, [start + i * stagger, start + i * stagger + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p * (1 - out),
              translate: `0px ${(1 - p) * 28 - out * 16}px`,
              filter: `blur(${(1 - p) * 14 + out * 10}px)`,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

const GoldRule: React.FC<{ start: number; end: number; width?: number }> = ({ start, end, width = 220 }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const o = interpolate(f, [end - 12, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        width: width * p,
        height: 2,
        margin: "26px auto",
        opacity: o,
        background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`,
      }}
    />
  );
};

const Block: React.FC<{ top?: number; bottom?: number; children: React.ReactNode }> = ({ top, bottom, children }) => (
  <AbsoluteFill style={{ justifyContent: top !== undefined ? "flex-start" : "flex-end", paddingTop: top, paddingBottom: bottom, paddingLeft: 80, paddingRight: 80, textAlign: "center" }}>
    {children}
  </AbsoluteFill>
);

const shadow = "0 4px 40px rgba(0,0,0,0.65), 0 1px 3px rgba(0,0,0,0.5)";

const WhatsApp: React.FC<{ start: number }> = ({ start }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.34, 1.56, 0.64, 1) });
  const shine = interpolate(f, [start + 30, start + 70], [-120, 220], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        margin: "40px auto 0",
        display: "inline-flex",
        alignItems: "center",
        gap: 22,
        padding: "26px 46px",
        borderRadius: 999,
        border: `2px solid ${GOLD}`,
        background: "rgba(16,13,10,0.55)",
        opacity: p,
        scale: `${0.85 + 0.15 * p}`,
        position: "relative",
        overflow: "hidden",
        boxShadow: "0 0 60px rgba(232,198,144,0.25)",
      }}
    >
      <svg width="54" height="54" viewBox="0 0 32 32">
        <path
          fill="#25d366"
          d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.7l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9C5 9.9 10 5.1 16 5.1s11 4.8 11 10.7-4.9 10.6-11 10.6zm6-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a9 9 0 0 1-4.5-3.9c-.3-.6.3-.5 1-1.8.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.1-1.2 2.8 1.2 3.2 1.4 3.5 2.4 3.6 5.8 5c2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5s.3-1.3.2-1.5-.2-.2-.5-.4z"
        />
      </svg>
      <span style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: 50, color: CREAM, letterSpacing: 2 }}>053-623-3816</span>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(100deg, transparent 35%, rgba(255,240,210,0.35) 50%, transparent 65%)",
          translate: `${shine}% 0`,
        }}
      />
    </div>
  );
};

const Grain = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay" }}>
      <svg width="100%" height="100%">
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(random(`grain${f}`) * 1000)} />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
};

const Flash: React.FC<{ at: number; dur?: number; strength?: number }> = ({ at, dur = 26, strength = 0.85 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at - dur / 2, at, at + dur / 2], [0, strength, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (o <= 0) return null;
  return <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, rgba(255,236,200,1) 0%, rgba(232,198,144,0.6) 35%, rgba(16,13,10,0) 75%)", opacity: o, mixBlendMode: "screen" }} />;
};

const FadeFromBlack = () => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 20], [1, 0], { extrapolateRight: "clamp" });
  const end = interpolate(f, [1062, 1080], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#0d0a08", opacity: Math.max(o, end) }} />;
};

export const Overlay = () => {
  return (
    <>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(8,6,4,0.75) 100%)" }} />
      <Flash at={232} dur={30} strength={0.9} />
      <Flash at={885} dur={30} strength={0.3} />

      {/* 1 · brand birth */}
      <Block bottom={360}>
        <Reveal text="NAOR ROYAL TOURS" start={80} end={186} rtl={false} stagger={6} style={{ fontFamily: LATIN, fontSize: 64, letterSpacing: 8, whiteSpace: "nowrap", flexWrap: "nowrap", color: CREAM, textShadow: shadow }} />
        <GoldRule start={100} end={186} />
        <Reveal text="יועץ חוויות · חופשות בהתאמה אישית" start={110} end={186} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 44, color: GOLD, textShadow: shadow }} />
      </Block>

      {/* 2 · the world */}
      <Block top={260}>
        <Reveal text="כל העולם." start={262} end={352} style={{ fontFamily: HE_DISPLAY, fontSize: 132, color: CREAM, textShadow: shadow }} />
        <Reveal text="מתל אביב, לכל יעד שתחלמו עליו" start={278} end={352} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 46, color: GOLD, marginTop: 10, textShadow: shadow }} />
      </Block>

      {/* 3 · the corridor */}
      <Block bottom={250}>
        <Reveal text="טיסות ישירות" start={410} end={505} style={{ fontFamily: HE_DISPLAY, fontSize: 84, color: CREAM, textShadow: shadow }} />
        <Reveal text="מלונות במרכז · ביטול חינם" start={425} end={505} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 46, color: GOLD, marginTop: 8, textShadow: shadow }} />
      </Block>
      <Block bottom={250}>
        <Reveal text="חופשות כשרות" start={512} end={598} style={{ fontFamily: HE_DISPLAY, fontSize: 84, color: CREAM, textShadow: shadow }} />
        <Reveal text="שבת, אוכל ובית חב״ד ליד המלון" start={526} end={598} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 46, color: GOLD, marginTop: 8, textShadow: shadow }} />
      </Block>

      {/* 4 · Naor */}
      <Block bottom={150}>
        <Reveal text="נאור" start={700} end={832} style={{ fontFamily: HE_DISPLAY, fontSize: 150, color: CREAM, textShadow: shadow, lineHeight: 1.05 }} />
        <Reveal text="יועץ החוויות האישי שלכם" start={716} end={832} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 50, color: GOLD, textShadow: shadow }} />
        <GoldRule start={735} end={832} width={300} />
        <Reveal text="ליווי אישי בוואטסאפ מהרגע הראשון ועד החזרה הביתה" start={748} end={832} stagger={2} style={{ fontFamily: HE_BODY, fontWeight: 300, fontSize: 40, color: CREAM, opacity: 0.92, textShadow: shadow }} />
      </Block>

      {/* 5 · finale */}
      <Block bottom={270}>
        <Reveal text="NAOR ROYAL TOURS" start={972} end={1100} rtl={false} stagger={6} style={{ fontFamily: LATIN, fontSize: 66, letterSpacing: 8, whiteSpace: "nowrap", flexWrap: "nowrap", color: CREAM, textShadow: shadow }} />
        <GoldRule start={988} end={1100} width={320} />
        <Reveal text="החופשה הבאה שלכם מתחילה בהודעה אחת" start={994} end={1100} style={{ fontFamily: HE_DISPLAY, fontSize: 52, color: GOLD, textShadow: shadow }} />
        <div style={{ textAlign: "center" }}>
          <WhatsApp start={1012} />
        </div>
      </Block>

      <Grain />
      <FadeFromBlack />
    </>
  );
};
