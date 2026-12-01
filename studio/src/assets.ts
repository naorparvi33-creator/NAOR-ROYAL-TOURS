import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { feature } from "topojson-client";
import landTopo from "world-atlas/land-110m.json";

export const DESTS = [
  { code: "ath", name: "יוון", line: "איים, שקיעות וים כחול" },
  { code: "prg", name: "פראג", line: "עיר מאגדה וגשרים עתיקים" },
  { code: "dxb", name: "דובאי", line: "יוקרה ושמש כל השנה" },
  { code: "bud", name: "בודפשט", line: "מרחצאות חמים ואורות הדנובה" },
  { code: "fco", name: "איטליה", line: "העיר הנצחית ואוכל כשר" },
  { code: "lca", name: "קפריסין", line: "חוף, שקט ושעת טיסה" },
];

export const PORTRAIT_W = 90;
export const PORTRAIT_H = 120;

export type Assets = {
  cards: THREE.Texture[];
  portrait: THREE.Texture;
  globe: THREE.Texture;
  portraitPixels: Float32Array; // rgb per particle, PORTRAIT_W*PORTRAIT_H
};

const FONTS: [string, string, string][] = [
  ["Frank Ruhl Libre", "frankruhllibre-500-hebrew.woff2", "500"],
  ["Frank Ruhl Libre", "frankruhllibre-500-latin.woff2", "500"],
  ["Heebo", "heebo-300-hebrew.woff2", "300"],
  ["Heebo", "heebo-300-latin.woff2", "300"],
  ["Bodoni Moda", "bodonimoda-500-latin.woff2", "500"],
  ["IBM Plex Mono", "ibmplexmono-500-latin.woff2", "500"],
];

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });

const tex = (c: HTMLCanvasElement | HTMLImageElement) => {
  const t = c instanceof HTMLCanvasElement ? new THREE.CanvasTexture(c) : new THREE.Texture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

const drawCover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) => {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
};

const makeCard = (img: HTMLImageElement, name: string, line: string, idx: number) => {
  const W = 720;
  const H = 1040;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  drawCover(ctx, img, W, H);
  const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
  g.addColorStop(0, "rgba(16,13,10,0)");
  g.addColorStop(1, "rgba(16,13,10,0.92)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const top = ctx.createLinearGradient(0, 0, 0, 220);
  top.addColorStop(0, "rgba(16,13,10,0.6)");
  top.addColorStop(1, "rgba(16,13,10,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 220);
  // inset gold frame
  ctx.strokeStyle = "rgba(232,198,144,0.85)";
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(244,236,224,0.85)";
  ctx.font = '500 26px "Bodoni Moda"';
  ctx.letterSpacing = "8px";
  ctx.fillText("NAOR ROYAL TOURS", W / 2, 92);
  ctx.letterSpacing = "0px";
  ctx.font = '500 22px "IBM Plex Mono"';
  ctx.fillStyle = "rgba(232,198,144,0.9)";
  ctx.fillText(`0${idx + 1} / 06`, W / 2, 128);
  ctx.direction = "rtl";
  ctx.fillStyle = "#fffcf7";
  ctx.font = '500 120px "Frank Ruhl Libre"';
  ctx.fillText(name, W / 2, H - 170);
  ctx.fillStyle = "rgba(232,198,144,0.95)";
  ctx.font = '300 40px "Heebo"';
  ctx.fillText(line, W / 2, H - 100);
  return tex(c);
};

type Ring = [number, number][];
const makeGlobe = () => {
  const W = 4096;
  const H = 2048;
  const mask = document.createElement("canvas");
  mask.width = W;
  mask.height = H;
  const m = mask.getContext("2d")!;
  m.fillStyle = "#fff";
  const land = feature(landTopo as any, (landTopo as any).objects.land) as any;
  const polys: Ring[][] =
    land.type === "FeatureCollection"
      ? land.features.flatMap((f: any) =>
          f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
        )
      : land.geometry.type === "Polygon"
        ? [land.geometry.coordinates]
        : land.geometry.coordinates;
  for (const poly of polys) {
    m.beginPath();
    for (const ring of poly) {
      // unwrap longitudes so rings crossing the antimeridian (Eurasia, Antarctica) stay continuous
      const pts: [number, number][] = [];
      let prev = ring[0][0];
      let shift = 0;
      for (const [lon, lat] of ring) {
        if (lon - prev > 180) shift -= 360;
        else if (prev - lon > 180) shift += 360;
        prev = lon;
        pts.push([lon + shift, lat]);
      }
      const span = pts[pts.length - 1][0] - pts[0][0];
      if (Math.abs(span) > 180) {
        pts.push([pts[pts.length - 1][0], -90], [pts[0][0], -90]);
      }
      for (const off of [-360, 0, 360]) {
        pts.forEach(([lon, lat], i) => {
          const x = ((lon + off + 180) / 360) * W;
          const y = ((90 - lat) / 180) * H;
          if (i === 0) m.moveTo(x, y);
          else m.lineTo(x, y);
        });
        m.closePath();
      }
    }
    m.fill("evenodd");
  }
  const md = m.getImageData(0, 0, W, H).data;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0c0a08");
  bg.addColorStop(0.5, "#1a140f");
  bg.addColorStop(1, "#0c0a08");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(232,198,144,0.10)";
  ctx.lineWidth = 2;
  for (let lon = -180; lon <= 180; lon += 15) {
    const x = ((lon + 180) / 360) * W;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  const step = 12;
  for (let y = step / 2; y < H; y += step) {
    const lat = 90 - (y / H) * 180;
    const stretch = 1 / Math.max(0.15, Math.cos((lat * Math.PI) / 180));
    const sx = step * Math.min(stretch, 6);
    for (let x = sx / 2; x < W; x += sx) {
      const i = (Math.floor(y) * W + Math.floor(x)) * 4;
      if (md[i] > 128) {
        const shade = 0.65 + 0.35 * Math.sin(x * 0.013 + y * 0.021);
        ctx.fillStyle = `rgba(${Math.round(216 + 24 * shade)},${Math.round(170 + 28 * shade)},${Math.round(110 + 20 * shade)},${0.55 + 0.4 * shade})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 3.4 * Math.min(stretch, 3), 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return tex(c);
};

export const useAssets = () => {
  const [handle] = useState(() => delayRender("Loading fonts, images and textures"));
  const [assets, setAssets] = useState<Assets | null>(null);

  useEffect(() => {
    (async () => {
      await Promise.all(
        FONTS.map(async ([family, file, weight]) => {
          const ff = new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, { weight });
          await ff.load();
          document.fonts.add(ff);
        }),
      );
      await document.fonts.ready;
      const [naor, ...dests] = await Promise.all([
        loadImage(staticFile("naor.webp")),
        ...DESTS.map((d) => loadImage(staticFile(`dest/${d.code}-tall.webp`))),
      ]);
      const cards = dests.map((img, i) => makeCard(img, DESTS[i].name, DESTS[i].line, i));

      // portrait texture, gently graded warm
      const pc = document.createElement("canvas");
      pc.width = 900;
      pc.height = 1200;
      const pctx = pc.getContext("2d")!;
      pctx.filter = "contrast(1.06) saturate(0.92) brightness(1.04)";
      drawCover(pctx, naor, 900, 1200);
      pctx.filter = "none";
      const vg = pctx.createRadialGradient(450, 560, 300, 450, 600, 820);
      vg.addColorStop(0, "rgba(16,13,10,0)");
      vg.addColorStop(1, "rgba(16,13,10,0.55)");
      pctx.fillStyle = vg;
      pctx.fillRect(0, 0, 900, 1200);
      const portrait = tex(pc);

      const sc = document.createElement("canvas");
      sc.width = PORTRAIT_W;
      sc.height = PORTRAIT_H;
      const sctx = sc.getContext("2d")!;
      sctx.drawImage(pc, 0, 0, PORTRAIT_W, PORTRAIT_H);
      const d = sctx.getImageData(0, 0, PORTRAIT_W, PORTRAIT_H).data;
      const portraitPixels = new Float32Array(PORTRAIT_W * PORTRAIT_H * 3);
      for (let i = 0; i < PORTRAIT_W * PORTRAIT_H; i++) {
        portraitPixels[i * 3] = Math.pow(d[i * 4] / 255, 2.2);
        portraitPixels[i * 3 + 1] = Math.pow(d[i * 4 + 1] / 255, 2.2);
        portraitPixels[i * 3 + 2] = Math.pow(d[i * 4 + 2] / 255, 2.2);
      }

      setAssets({ cards, portrait, globe: makeGlobe(), portraitPixels });
      continueRender(handle);
    })().catch((e) => {
      console.error(e);
      throw e;
    });
  }, [handle]);

  return assets;
};
