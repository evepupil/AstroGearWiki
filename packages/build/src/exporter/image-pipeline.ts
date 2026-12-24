import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname, isAbsolute, join, resolve } from "node:path";
import sharp, { type Metadata } from "sharp";
import { DEEP_SKY_TARGETS } from "@astrogear/astro-core";
import type { Brand, BrandMark, CatalogItem, ProductImageMeta } from "@astrogear/catalog";
import type { StoredAsset } from "@astrogear/storage";

export interface GeneratedTargetImage {
  readonly targetId: string;
  readonly filename: string;
  readonly filePath: string;
  readonly urlPath: string;
  readonly width: number;
  readonly height: number;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly source: "real" | "synthetic";
}

export interface TargetImagePipelineReport {
  readonly outputDir: string;
  readonly files: readonly GeneratedTargetImage[];
  readonly totalBytes: number;
  readonly realCount: number;
  readonly syntheticCount: number;
}

export interface GenerateTargetImagesOptions {
  readonly realTargetsDir?: string;
  readonly maxDimension?: number;
  readonly webpQuality?: number;
}

const CANVAS_SIZE = 800;
const SKY_BG = "#0B101B";

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function renderStarfield(seedKey: string, starCount: number, excludeCenterRadius = 0): string {
  const rand = createSeededRandom(hashSeed(seedKey));
  const starColors = ["#E8F1FF", "#DCE8FF", "#FFFFFF", "#FFF4DF", "#FFD7A8", "#BBD4FF", "#CFE2FF"];
  const parts: string[] = [];

  for (let i = 0; i < starCount; i += 1) {
    const x = rand() * CANVAS_SIZE;
    const y = rand() * CANVAS_SIZE;
    if (excludeCenterRadius > 0) {
      const dx = x - CANVAS_SIZE / 2;
      const dy = y - CANVAS_SIZE / 2;
      if (Math.hypot(dx, dy) < excludeCenterRadius) {
        continue;
      }
    }
    const brightness = rand();
    const radius =
      brightness > 0.985 ? 2.1 + rand() * 0.85 : brightness > 0.9 ? 1.15 + rand() * 0.6 : 0.4 + rand() * 0.55;
    const opacity = brightness > 0.985 ? 0.95 : brightness > 0.8 ? 0.48 + rand() * 0.42 : 0.14 + rand() * 0.34;
    const color = starColors[Math.floor(rand() * starColors.length)] ?? "#FFFFFF";

    parts.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="${color}" opacity="${opacity.toFixed(2)}" />`,
    );
    if (brightness > 0.985) {
      const haloR = (radius * 3.4).toFixed(1);
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${haloR}" fill="${color}" opacity="0.2" filter="url(#softBlur)" />`,
      );
    }
  }
  return parts.join("\n");
}

function renderOrganicCloudKnots(
  seedKey: string,
  count: number,
  centerX: number,
  centerY: number,
  spreadX: number,
  spreadY: number,
  colors: readonly string[],
  minR: number,
  maxR: number,
  maxOpacity: number,
): string {
  const rand = createSeededRandom(hashSeed(seedKey));
  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand());
    const x = centerX + Math.cos(angle) * spreadX * dist;
    const y = centerY + Math.sin(angle) * spreadY * dist;
    const rx = minR + rand() * (maxR - minR);
    const ry = rx * (0.45 + rand() * 0.65);
    const rot = rand() * 180;
    const color = colors[Math.floor(rand() * colors.length)] ?? colors[0] ?? "#FFFFFF";
    const opacity = (0.25 + rand() * 0.75) * maxOpacity;
    parts.push(
      `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${color}" opacity="${opacity.toFixed(2)}" />`,
    );
  }
  return parts.join("\n");
}

function renderM31Body(): string {
  const knots = renderOrganicCloudKnots(
    "m31-knots",
    42,
    0,
    0,
    240,
    58,
    ["#8CB4F5", "#EBD5B3", "#B9CBEB", "#261C2B"],
    10,
    38,
    0.26,
  );
  return `
    <g transform="translate(400 400) rotate(-35)">
      <ellipse cx="0" cy="0" rx="355" ry="118" fill="url(#m31Halo)" opacity="0.96" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaOrganic)">
        <ellipse cx="0" cy="0" rx="295" ry="90" fill="url(#m31Disk)" opacity="0.92" />
        ${knots}
      </g>
      <ellipse cx="0" cy="0" rx="205" ry="58" fill="url(#m31Mid)" opacity="0.92" filter="url(#softBlur)" />
      <!-- Dust lanes -->
      <path d="M -255 -6 C -155 -52, 85 -56, 248 -12" fill="none" stroke="#18121B" stroke-width="13" opacity="0.54" filter="url(#nebulaFine)" />
      <path d="M -230 18 C -115 -20, 115 -24, 222 12" fill="none" stroke="#1F1622" stroke-width="9" opacity="0.48" filter="url(#softBlur)" />
      <path d="M -185 40 C -70 64, 100 58, 198 30" fill="none" stroke="#16111B" stroke-width="10" opacity="0.44" filter="url(#medBlur)" />
      <!-- Warm luminous bulge and bright core -->
      <ellipse cx="0" cy="0" rx="90" ry="40" fill="url(#m31Core)" opacity="0.96" filter="url(#softBlur)" />
      <ellipse cx="0" cy="0" rx="30" ry="18" fill="#FFF7E2" opacity="0.98" filter="url(#softBlur)" />
      <!-- M32 compact elliptical satellite -->
      <circle cx="14" cy="96" r="24" fill="url(#m32Glow)" opacity="0.92" filter="url(#softBlur)" />
      <circle cx="14" cy="96" r="7" fill="#FFF8E8" opacity="0.95" />
      <!-- M110 diffuse satellite -->
      <ellipse cx="-42" cy="-148" rx="46" ry="25" transform="rotate(14 -42 -148)" fill="url(#m32Glow)" opacity="0.72" filter="url(#medBlur)" />
    </g>
  `;
}

function renderM42Body(): string {
  const outerWisps = renderOrganicCloudKnots(
    "m42-wisps",
    55,
    400,
    415,
    240,
    210,
    ["#D96AA6", "#9E3C76", "#6D357D", "#5FC8D8", "#3B224C"],
    18,
    72,
    0.34,
  );
  return `
    <g>
      <ellipse cx="400" cy="422" rx="295" ry="255" fill="url(#m42Outer)" opacity="0.88" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaOrganic)">
        <path d="M 152 412 C 202 258, 340 245, 415 316 C 516 244, 628 292, 646 432 C 584 562, 472 626, 358 592 C 242 558, 174 514, 152 412 Z" fill="url(#m42Wings)" opacity="0.86" />
        ${outerWisps}
      </g>
      <g filter="url(#nebulaFine)">
        <ellipse cx="406" cy="408" rx="138" ry="120" fill="url(#m42Oiii)" opacity="0.86" />
        <!-- Sweeping bright bar & Fish's Mouth dust lane -->
        <path d="M 332 456 C 378 468, 434 462, 488 430" fill="none" stroke="#F6A6CE" stroke-width="10" opacity="0.52" />
        <path d="M 412 400 C 462 374, 518 346, 566 322 C 534 374, 490 416, 434 422 Z" fill="#130E1C" opacity="0.74" />
      </g>
      <!-- Bright Trapezium core -->
      <circle cx="400" cy="410" r="56" fill="url(#m42Core)" opacity="0.96" filter="url(#softBlur)" />
      <circle cx="396" cy="408" r="3.1" fill="#FFFFFF" />
      <circle cx="404" cy="412" r="2.7" fill="#E8F4FF" />
      <circle cx="402" cy="404" r="2.2" fill="#FFFFFF" />
      <circle cx="394" cy="415" r="2.0" fill="#D8EEFF" />
      <!-- M43 comma nebula -->
      <circle cx="428" cy="290" r="48" fill="url(#m43Glow)" opacity="0.84" filter="url(#nebulaFine)" />
      <circle cx="428" cy="290" r="4.0" fill="#FFF4E6" />
      <!-- Running Man blue reflection nebula above -->
      <ellipse cx="435" cy="168" rx="92" ry="64" fill="url(#blueReflect)" opacity="0.66" filter="url(#nebulaOrganic)" />
      <circle cx="432" cy="168" r="3.2" fill="#DDF0FF" />
    </g>
  `;
}

function renderM45Body(): string {
  const sisters: readonly { readonly x: number; readonly y: number; readonly r: number; readonly glow: number }[] = [
    { x: 382, y: 394, r: 6.2, glow: 136 },
    { x: 472, y: 452, r: 5.2, glow: 124 },
    { x: 294, y: 344, r: 5.0, glow: 116 },
    { x: 274, y: 326, r: 3.6, glow: 76 },
    { x: 450, y: 318, r: 4.9, glow: 118 },
    { x: 526, y: 378, r: 4.8, glow: 112 },
    { x: 492, y: 294, r: 4.2, glow: 94 },
    { x: 516, y: 334, r: 3.6, glow: 80 },
    { x: 454, y: 266, r: 3.3, glow: 70 },
  ];

  const wisps = `
    <g filter="url(#nebulaOrganic)">
      <ellipse cx="410" cy="382" rx="270" ry="222" fill="url(#m45Cloud)" opacity="0.76" />
      <path d="M 340 468 C 430 426, 520 444, 608 494" fill="none" stroke="#68B5FF" stroke-width="24" opacity="0.28" />
      <path d="M 326 492 C 420 462, 508 476, 592 528" fill="none" stroke="#4D9EFF" stroke-width="16" opacity="0.24" />
      <path d="M 244 362 C 330 326, 428 318, 525 344" fill="none" stroke="#7AC2FF" stroke-width="22" opacity="0.22" />
    </g>
  `;

  const starSvg = sisters
    .map((s) => {
      const spike = s.r * 9.5;
      return `
        <circle cx="${String(s.x)}" cy="${String(s.y)}" r="${String(s.glow)}" fill="url(#blueReflect)" opacity="0.56" filter="url(#heavyBlur)" />
        <circle cx="${String(s.x)}" cy="${String(s.y)}" r="${(s.r * 4.2).toFixed(1)}" fill="#9FD4FF" opacity="0.4" filter="url(#softBlur)" />
        <line x1="${(s.x - spike).toFixed(1)}" y1="${String(s.y)}" x2="${(s.x + spike).toFixed(1)}" y2="${String(s.y)}" stroke="#CBE7FF" stroke-width="1.2" opacity="0.58" />
        <line x1="${String(s.x)}" y1="${(s.y - spike).toFixed(1)}" x2="${String(s.x)}" y2="${(s.y + spike).toFixed(1)}" stroke="#CBE7FF" stroke-width="1.2" opacity="0.58" />
        <circle cx="${String(s.x)}" cy="${String(s.y)}" r="${s.r.toFixed(1)}" fill="#F6FBFF" />
      `;
    })
    .join("\n");

  return `<g>${wisps}${starSvg}</g>`;
}

function renderNgc7000Body(): string {
  const haClouds = renderOrganicCloudKnots(
    "ngc7000-clouds",
    68,
    430,
    340,
    220,
    220,
    ["#F2666A", "#C4334A", "#9B253B", "#FF9A86", "#5E192A"],
    16,
    66,
    0.36,
  );
  return `
    <g>
      <ellipse cx="415" cy="395" rx="320" ry="290" fill="url(#haDeepBg)" opacity="0.72" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaOrganic)">
        <path d="M 270 150 C 370 112, 545 142, 608 242 C 646 312, 616 406, 548 455 C 508 484, 514 574, 488 648 C 446 664, 412 630, 416 566 C 420 500, 444 456, 396 420 C 344 388, 304 422, 260 402 C 216 376, 206 236, 270 150 Z" fill="url(#haBright)" opacity="0.9" />
        ${haClouds}
        <path d="M 142 355 C 185 312, 245 335, 258 418 C 272 505, 232 586, 174 568 C 124 548, 110 412, 142 355 Z" fill="url(#haWarm)" opacity="0.76" />
        <!-- Bright ionized Cygnus Wall ridge -->
        <path d="M 384 448 C 426 468, 458 514, 478 594 C 446 566, 414 522, 372 488 Z" fill="#FFA48E" opacity="0.72" />
        <!-- Dark Gulf of Mexico LDN 935 dust rift -->
        <path d="M 244 384 C 304 374, 374 410, 408 480 C 418 552, 378 634, 314 630 C 262 624, 222 522, 244 384 Z" fill="#0C101B" opacity="0.9" />
      </g>
    </g>
  `;
}

function renderNgc2244Body(): string {
  const petalClouds = renderOrganicCloudKnots(
    "ngc2244-petals",
    72,
    400,
    400,
    255,
    255,
    ["#F2686E", "#CC374D", "#9B253C", "#FF9C8A", "#681C2E"],
    16,
    62,
    0.34,
  );
  return `
    <g>
      <circle cx="400" cy="400" r="295" fill="url(#rosetteOuter)" opacity="0.86" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaOrganic)">
        <circle cx="400" cy="400" r="228" fill="none" stroke="url(#rosetteRing)" stroke-width="112" opacity="0.9" />
        ${petalClouds}
        <circle cx="400" cy="400" r="102" fill="#181F30" opacity="0.72" />
        <circle cx="400" cy="400" r="108" fill="url(#rosetteCore)" opacity="0.78" />
        <!-- Dark Bok globules and radial dust pillars -->
        <path d="M 244 330 C 292 346, 326 364, 344 380" fill="none" stroke="#160C13" stroke-width="16" opacity="0.64" />
        <path d="M 530 282 C 492 324, 464 352, 446 370" fill="none" stroke="#160C13" stroke-width="14" opacity="0.6" />
        <path d="M 488 548 C 460 500, 444 468, 434 446" fill="none" stroke="#160C13" stroke-width="15" opacity="0.56" />
        <path d="M 310 540 C 338 504, 356 472, 368 450" fill="none" stroke="#160C13" stroke-width="12" opacity="0.5" />
      </g>
      <!-- Central NGC 2244 open cluster O-type stars -->
      <circle cx="386" cy="390" r="4.0" fill="#E8F4FF" />
      <circle cx="418" cy="384" r="3.6" fill="#F0F7FF" />
      <circle cx="404" cy="416" r="3.4" fill="#DDEEFF" />
      <circle cx="372" cy="418" r="2.8" fill="#FFFFFF" />
      <circle cx="430" cy="412" r="2.7" fill="#E4F2FF" />
      <circle cx="398" cy="368" r="2.5" fill="#F4F9FF" />
    </g>
  `;
}

function renderFullMoonBody(): string {
  const rand = createSeededRandom(hashSeed("astrogearwiki:moon-craters"));
  const craters: string[] = [];
  for (let i = 0; i < 160; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 224;
    const cx = 400 + Math.cos(angle) * dist;
    const cy = 400 + Math.sin(angle) * dist;
    const r = 1.8 + Math.pow(rand(), 2.2) * 16;
    const shade = rand() > 0.45 ? "#7C818B" : "#F6F6F2";
    const opacity = 0.1 + rand() * 0.24;
    craters.push(
      `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${shade}" opacity="${opacity.toFixed(2)}" />`,
    );
    if (r > 5) {
      craters.push(
        `<circle cx="${(cx - r * 0.14).toFixed(1)}" cy="${(cy - r * 0.14).toFixed(1)}" r="${(r * 0.85).toFixed(1)}" fill="none" stroke="#F8F8F4" stroke-width="0.9" opacity="0.22" />`,
      );
    }
  }

  return `
    <g>
      <circle cx="400" cy="400" r="275" fill="url(#moonHalo)" opacity="0.34" filter="url(#heavyBlur)" />
      <g clip-path="url(#moonClip)">
        <circle cx="400" cy="400" r="236" fill="url(#moonSurface)" />
        <!-- Organic lunar maria texture -->
        <g filter="url(#lunarTexture)">
          <ellipse cx="332" cy="316" rx="76" ry="64" transform="rotate(-14 332 316)" fill="#666C77" opacity="0.62" />
          <ellipse cx="446" cy="322" rx="52" ry="48" fill="#636974" opacity="0.58" />
          <ellipse cx="486" cy="398" rx="64" ry="52" transform="rotate(18 486 398)" fill="#5E6470" opacity="0.6" />
          <ellipse cx="278" cy="404" rx="74" ry="96" transform="rotate(-12 278 404)" fill="#6B717D" opacity="0.52" />
          <ellipse cx="348" cy="472" rx="56" ry="40" fill="#6E7480" opacity="0.48" />
          <ellipse cx="556" cy="356" rx="28" ry="22" fill="#575D68" opacity="0.64" />
        </g>
        <!-- Crisp crater rims & regolith detail -->
        <g>${craters.join("\n")}</g>
        <!-- Tycho & Copernicus ejecta ray systems -->
        <g stroke="#F8F8F4" stroke-linecap="round" opacity="0.28" filter="url(#softBlur)">
          <line x1="372" y1="538" x2="245" y2="392" stroke-width="3.5" />
          <line x1="372" y1="538" x2="346" y2="294" stroke-width="3" />
          <line x1="372" y1="538" x2="494" y2="366" stroke-width="3.5" />
          <line x1="372" y1="538" x2="544" y2="486" stroke-width="2.5" />
          <line x1="372" y1="538" x2="262" y2="546" stroke-width="2.5" />
        </g>
        <circle cx="372" cy="538" r="10" fill="#FAFAF6" opacity="0.88" />
        <circle cx="372" cy="538" r="5" fill="#C7CAD0" opacity="0.65" />
        <circle cx="322" cy="378" r="8.5" fill="#F2F3EE" opacity="0.78" />
        <circle cx="400" cy="400" r="236" fill="url(#moonLimb)" />
      </g>
    </g>
  `;
}

function renderIc1805Body(): string {
  const heartClouds = renderOrganicCloudKnots(
    "ic1805-clouds",
    66,
    400,
    395,
    240,
    225,
    ["#F56E70", "#C8344B", "#932037", "#FF9D8E", "#5C182A"],
    16,
    60,
    0.34,
  );
  return `
    <g>
      <ellipse cx="400" cy="405" rx="315" ry="290" fill="url(#haDeepBg)" opacity="0.72" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaOrganic)">
        <path d="M 400 622 C 266 534, 152 442, 162 316 C 170 212, 260 158, 344 202 C 376 218, 392 252, 400 282 C 412 248, 434 214, 474 198 C 562 162, 646 226, 636 332 C 624 446, 514 542, 400 622 Z" fill="url(#heartMain)" opacity="0.86" />
        ${heartClouds}
        <ellipse cx="404" cy="392" rx="110" ry="92" fill="#1F1220" opacity="0.64" />
        <ellipse cx="404" cy="388" rx="66" ry="52" fill="url(#heartCore)" opacity="0.9" />
        <ellipse cx="536" cy="540" rx="60" ry="44" transform="rotate(-24 536 540)" fill="url(#haBright)" opacity="0.86" />
      </g>
    </g>
  `;
}

function renderM51Body(): string {
  const rand = createSeededRandom(hashSeed("astrogearwiki:m51-hii"));
  const hiiKnots: string[] = [];
  for (let arm = 0; arm < 2; arm += 1) {
    const baseAngle = arm * Math.PI;
    for (let step = 0; step < 36; step += 1) {
      const t = step / 36;
      const theta = baseAngle + t * Math.PI * 2.55;
      const r = 24 + Math.pow(t, 1.12) * 188;
      const x = 380 + Math.cos(theta) * r * 1.04;
      const y = 426 + Math.sin(theta) * r * 0.96;
      const knotR = 3.5 + rand() * 8.5;
      const color = rand() > 0.65 ? "#F28BB4" : "#99C4FF";
      hiiKnots.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${knotR.toFixed(1)}" fill="${color}" opacity="${(0.28 + rand() * 0.4).toFixed(2)}" />`,
      );
    }
  }

  return `
    <g>
      <ellipse cx="386" cy="422" rx="260" ry="225" fill="url(#m51Halo)" opacity="0.84" filter="url(#heavyBlur)" />
      <g filter="url(#nebulaFine)">
        <path d="M 380 426 C 325 384, 314 306, 378 274 C 454 236, 540 288, 546 376 C 552 478, 464 566, 346 568 C 238 570, 174 476, 198 368" fill="none" stroke="url(#m51Arm)" stroke-width="34" stroke-linecap="round" opacity="0.72" />
        <path d="M 380 426 C 436 462, 452 530, 386 560 C 308 594, 224 536, 224 446 C 224 342, 312 248, 434 234 C 488 228, 524 218, 554 202" fill="none" stroke="url(#m51Arm)" stroke-width="30" stroke-linecap="round" opacity="0.7" />
        ${hiiKnots.join("\n")}
      </g>
      <circle cx="380" cy="426" r="56" fill="url(#m31Core)" opacity="0.96" filter="url(#softBlur)" />
      <circle cx="380" cy="426" r="20" fill="#FFF9EA" opacity="0.98" />
      <ellipse cx="556" cy="202" rx="70" ry="50" transform="rotate(-22 556 202)" fill="url(#m32Glow)" opacity="0.88" filter="url(#nebulaFine)" />
      <circle cx="556" cy="202" r="16" fill="#FFF4DD" opacity="0.96" filter="url(#softBlur)" />
    </g>
  `;
}

function buildTargetSvg(targetId: string): string {
  const excludeRadius = targetId === "full-moon" ? 242 : 0;
  const starCount = targetId === "full-moon" ? 180 : 680;
  const stars = renderStarfield(`astrogearwiki:${targetId}`, starCount, excludeRadius);

  let body: string;
  switch (targetId) {
    case "m31":
      body = renderM31Body();
      break;
    case "m42":
      body = renderM42Body();
      break;
    case "m45":
      body = renderM45Body();
      break;
    case "ngc7000":
      body = renderNgc7000Body();
      break;
    case "ngc2244":
      body = renderNgc2244Body();
      break;
    case "full-moon":
      body = renderFullMoonBody();
      break;
    case "ic1805":
      body = renderIc1805Body();
      break;
    case "m51":
      body = renderM51Body();
      break;
    default:
      body = renderM31Body();
      break;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${String(CANVAS_SIZE)}" height="${String(CANVAS_SIZE)}" viewBox="0 0 ${String(CANVAS_SIZE)} ${String(CANVAS_SIZE)}">
  <defs>
    <filter id="softBlur" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="8" />
    </filter>
    <filter id="medBlur" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="18" />
    </filter>
    <filter id="heavyBlur" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="34" />
    </filter>
    <filter id="nebulaOrganic" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="17" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="48" xChannelSelector="R" yChannelSelector="G" result="displaced" />
      <feGaussianBlur in="displaced" stdDeviation="6" />
    </filter>
    <filter id="nebulaFine" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3" seed="9" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="24" xChannelSelector="R" yChannelSelector="G" result="displaced" />
      <feGaussianBlur in="displaced" stdDeviation="4" />
    </filter>
    <filter id="lunarTexture" x="-15%" y="-15%" width="130%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="4" seed="42" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="28" xChannelSelector="R" yChannelSelector="G" result="displaced" />
      <feGaussianBlur in="displaced" stdDeviation="5" />
    </filter>

    <radialGradient id="skyVignette" cx="50%" cy="50%" r="72%">
      <stop offset="0%" stop-color="#111A2E" />
      <stop offset="65%" stop-color="${SKY_BG}" />
      <stop offset="100%" stop-color="#070B13" />
    </radialGradient>

    <radialGradient id="m31Halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#9EB8E8" stop-opacity="0.55" />
      <stop offset="55%" stop-color="#4A6494" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m31Disk" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FCE7C2" stop-opacity="0.88" />
      <stop offset="48%" stop-color="#B9C8E4" stop-opacity="0.55" />
      <stop offset="82%" stop-color="#607CB0" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m31Mid" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF2D6" stop-opacity="0.96" />
      <stop offset="60%" stop-color="#DFC49C" stop-opacity="0.58" />
      <stop offset="100%" stop-color="#6F86B5" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m31Core" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFDF4" stop-opacity="1" />
      <stop offset="45%" stop-color="#FFE6BA" stop-opacity="0.88" />
      <stop offset="100%" stop-color="#C89E72" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m32Glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF6E2" stop-opacity="0.95" />
      <stop offset="50%" stop-color="#D4BFA2" stop-opacity="0.5" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="m42Outer" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#C24B8A" stop-opacity="0.62" />
      <stop offset="58%" stop-color="#6E2E5E" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m42Wings" cx="48%" cy="46%" r="54%">
      <stop offset="0%" stop-color="#EE7FB8" stop-opacity="0.88" />
      <stop offset="48%" stop-color="#B94B7E" stop-opacity="0.6" />
      <stop offset="82%" stop-color="#5E2D6A" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m42Oiii" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#D8FFF8" stop-opacity="0.96" />
      <stop offset="45%" stop-color="#6ED7DC" stop-opacity="0.72" />
      <stop offset="85%" stop-color="#8A57B8" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m42Core" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1" />
      <stop offset="42%" stop-color="#E5FFFB" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#7EE0E5" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m43Glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFCAE0" stop-opacity="0.9" />
      <stop offset="55%" stop-color="#C25582" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="blueReflect" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#B8E2FF" stop-opacity="0.82" />
      <stop offset="45%" stop-color="#4A94EA" stop-opacity="0.42" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="m45Cloud" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#4C8FE0" stop-opacity="0.42" />
      <stop offset="65%" stop-color="#224A85" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="haDeepBg" cx="50%" cy="50%" r="52%">
      <stop offset="0%" stop-color="#9A263C" stop-opacity="0.45" />
      <stop offset="65%" stop-color="#4B1525" stop-opacity="0.24" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="haBright" cx="52%" cy="46%" r="52%">
      <stop offset="0%" stop-color="#FF786E" stop-opacity="0.88" />
      <stop offset="52%" stop-color="#CE3A4E" stop-opacity="0.68" />
      <stop offset="88%" stop-color="#751E32" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="haWarm" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#F26C66" stop-opacity="0.78" />
      <stop offset="60%" stop-color="#AE3246" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="rosetteOuter" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#9C2A44" stop-opacity="0.3" />
      <stop offset="62%" stop-color="#B8354E" stop-opacity="0.54" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="rosetteRing" cx="50%" cy="50%" r="50%">
      <stop offset="35%" stop-color="#FF7F78" stop-opacity="0.92" />
      <stop offset="72%" stop-color="#D43E52" stop-opacity="0.78" />
      <stop offset="100%" stop-color="#721D32" stop-opacity="0.2" />
    </radialGradient>
    <radialGradient id="rosetteCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#60B6D6" stop-opacity="0.45" />
      <stop offset="65%" stop-color="#35587A" stop-opacity="0.25" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="heartMain" cx="50%" cy="48%" r="52%">
      <stop offset="0%" stop-color="#FF867E" stop-opacity="0.86" />
      <stop offset="54%" stop-color="#CB384E" stop-opacity="0.68" />
      <stop offset="88%" stop-color="#6B1B30" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="heartCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFDAD0" stop-opacity="0.9" />
      <stop offset="50%" stop-color="#7FD5DC" stop-opacity="0.58" />
      <stop offset="100%" stop-color="#C8465E" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="m51Halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#8CAEE8" stop-opacity="0.48" />
      <stop offset="60%" stop-color="#3B5385" stop-opacity="0.24" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="m51Arm" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#D7E6FF" />
      <stop offset="50%" stop-color="#7AA6EB" />
      <stop offset="100%" stop-color="#E5B7D6" />
    </linearGradient>

    <clipPath id="moonClip">
      <circle cx="400" cy="400" r="236" />
    </clipPath>
    <radialGradient id="moonHalo" cx="50%" cy="50%" r="50%">
      <stop offset="65%" stop-color="#DCE4F5" stop-opacity="0.6" />
      <stop offset="100%" stop-color="#0B101B" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="moonSurface" cx="44%" cy="42%" r="58%">
      <stop offset="0%" stop-color="#F2F1EA" />
      <stop offset="68%" stop-color="#D2D3CE" />
      <stop offset="100%" stop-color="#9A9EA6" />
    </radialGradient>
    <radialGradient id="moonLimb" cx="50%" cy="50%" r="50%">
      <stop offset="76%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#1B212E" stop-opacity="0.45" />
    </radialGradient>
  </defs>

  <rect width="${String(CANVAS_SIZE)}" height="${String(CANVAS_SIZE)}" fill="url(#skyVignette)" />
  ${stars}
  ${body}
</svg>`;
}

const REAL_TARGET_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;
const PRODUCT_IMAGE_EXTENSIONS = [".webp", ".png", ".jpg", ".jpeg", ".avif"] as const;
const BRAND_MARK_EXTENSIONS = [".svg", ".png", ".webp", ".jpg", ".jpeg"] as const;
const DEFAULT_PRODUCT_MAX_DIMENSION = 960;
const DEFAULT_PRODUCT_WEBP_QUALITY = 82;
const DEFAULT_TARGET_MAX_DIMENSION = 1200;
const DEFAULT_TARGET_WEBP_QUALITY = 86;
const BRAND_LOGO_BOX = { width: 600, height: 150 } as const;
const BRAND_ICON_SIZE = 256;
const BRAND_LIGHT_TONE_THRESHOLD = 0.8;

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const runWorker = async (): Promise<void> => {
    for (;;) {
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= items.length) {
        return;
      }
      const item = items[idx];
      if (item !== undefined) {
        results[idx] = await worker(item, idx);
      }
    }
  };
  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function findFirstExistingWithExtensions(
  directory: string,
  baseName: string,
  extensions: readonly string[],
): string | null {
  for (const ext of extensions) {
    const candidate = join(directory, `${baseName}${ext}`);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveAssetDiskPath(localPath: string, workspaceRoot: string): string {
  return isAbsolute(localPath) ? localPath : resolve(workspaceRoot, localPath);
}

async function cleanupOrphanWebpFiles(directory: string, activeFileNames: ReadonlySet<string>): Promise<number> {
  if (!existsSync(directory)) {
    return 0;
  }
  const entries = await readdir(directory, { withFileTypes: true });
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".webp")) {
      continue;
    }
    if (!activeFileNames.has(entry.name)) {
      await rm(join(directory, entry.name), { force: true });
      removed += 1;
    }
  }
  return removed;
}

export async function generateTargetImages(
  outputDir: string,
  options: GenerateTargetImagesOptions = {},
): Promise<TargetImagePipelineReport> {
  await mkdir(outputDir, { recursive: true });
  const maxDimension = options.maxDimension ?? DEFAULT_TARGET_MAX_DIMENSION;
  const webpQuality = options.webpQuality ?? DEFAULT_TARGET_WEBP_QUALITY;

  const files: GeneratedTargetImage[] = await Promise.all(
    DEEP_SKY_TARGETS.map(async (target) => {
      const realSourcePath =
        options.realTargetsDir !== undefined && existsSync(options.realTargetsDir)
          ? findFirstExistingWithExtensions(options.realTargetsDir, target.id, REAL_TARGET_EXTENSIONS)
          : null;

      let buffer: Buffer;
      let width: number;
      let height: number;
      let source: "real" | "synthetic";

      if (realSourcePath !== null) {
        const rawBytes = await readFile(realSourcePath);
        const processed = await sharp(rawBytes)
          .rotate()
          .resize(maxDimension, maxDimension, {
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: webpQuality, effort: 4 })
          .toBuffer({ resolveWithObject: true });
        buffer = processed.data;
        width = processed.info.width;
        height = processed.info.height;
        source = "real";
      } else {
        const svg = buildTargetSvg(target.id);
        const processed = await sharp(Buffer.from(svg, "utf8"))
          .resize(CANVAS_SIZE, CANVAS_SIZE)
          .webp({ quality: webpQuality, effort: 4 })
          .toBuffer({ resolveWithObject: true });
        buffer = processed.data;
        width = processed.info.width;
        height = processed.info.height;
        source = "synthetic";
      }

      const filename = `${target.id}.webp`;
      const filePath = join(outputDir, filename);
      await writeFile(filePath, buffer);

      const sha256 = createHash("sha256").update(buffer).digest("hex");
      return {
        targetId: target.id,
        filename,
        filePath,
        urlPath: `/images/targets/${filename}`,
        width,
        height,
        sizeBytes: buffer.byteLength,
        sha256,
        source,
      };
    }),
  );

  const totalBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const realCount = files.filter((f) => f.source === "real").length;
  const syntheticCount = files.length - realCount;

  return {
    outputDir,
    files,
    totalBytes,
    realCount,
    syntheticCount,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

async function detectIsOpaqueProductImage(orientedBuffer: Buffer, metadata: Metadata): Promise<boolean> {
  if (!metadata.hasAlpha) {
    return true;
  }
  const stats = await sharp(orientedBuffer).stats();
  if (stats.isOpaque) {
    return true;
  }

  const probeW = Math.max(1, Math.min(metadata.width, 128));
  const probeH = Math.max(1, Math.min(metadata.height, 128));
  const { data, info } = await sharp(orientedBuffer)
    .resize(probeW, probeH, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  if (width <= 0 || height <= 0 || channels < 4) {
    return true;
  }

  const alphaAt = (x: number, y: number): number => data[(y * width + x) * channels + 3] ?? 255;

  // Check all 4 corners first — transparent cutouts almost always have alpha < 250 in corners.
  const corners: readonly (readonly [number, number])[] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  for (const [cx, cy] of corners) {
    if (alphaAt(cx, cy) < 250) {
      return false;
    }
  }

  // Also sample all 4 outer borders for partial transparency.
  let borderPixels = 0;
  let transparentBorderPixels = 0;
  for (let x = 0; x < width; x += 1) {
    borderPixels += 2;
    if (alphaAt(x, 0) < 250) transparentBorderPixels += 1;
    if (alphaAt(x, height - 1) < 250) transparentBorderPixels += 1;
  }
  for (let y = 1; y < height - 1; y += 1) {
    borderPixels += 2;
    if (alphaAt(0, y) < 250) transparentBorderPixels += 1;
    if (alphaAt(width - 1, y) < 250) transparentBorderPixels += 1;
  }

  return borderPixels === 0 || transparentBorderPixels / borderPixels < 0.01;
}

async function sampleFourCornerBackgroundHex(orientedBuffer: Buffer, metadata: Metadata): Promise<string> {
  const probeW = Math.max(1, Math.min(metadata.width, 64));
  const probeH = Math.max(1, Math.min(metadata.height, 64));
  const { data, info } = await sharp(orientedBuffer)
    .resize(probeW, probeH, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  if (width <= 0 || height <= 0 || channels < 3) {
    return "#ffffff";
  }

  const inset = Math.min(1, Math.floor(Math.min(width, height) / 4));
  const coords: readonly (readonly [number, number])[] = [
    [inset, inset],
    [Math.max(0, width - 1 - inset), inset],
    [inset, Math.max(0, height - 1 - inset)],
    [Math.max(0, width - 1 - inset), Math.max(0, height - 1 - inset)],
  ];

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const [x, y] of coords) {
    const idx = (y * width + x) * channels;
    rSum += data[idx] ?? 255;
    gSum += data[idx + 1] ?? 255;
    bSum += data[idx + 2] ?? 255;
  }

  return rgbToHex(rSum / coords.length, gSum / coords.length, bSum / coords.length);
}

export interface ProcessedProductImage {
  readonly webpBuffer: Buffer;
  readonly width: number;
  readonly height: number;
  readonly opaque: boolean;
  readonly background?: string;
  readonly sha256: string;
}

export async function processProductImageBuffer(
  inputBuffer: Buffer,
  options: { readonly maxDimension?: number; readonly webpQuality?: number } = {},
): Promise<ProcessedProductImage> {
  const maxDimension = options.maxDimension ?? DEFAULT_PRODUCT_MAX_DIMENSION;
  const webpQuality = options.webpQuality ?? DEFAULT_PRODUCT_WEBP_QUALITY;

  const rawMeta = await sharp(inputBuffer).metadata();
  const needsExifRotate = rawMeta.orientation !== undefined && rawMeta.orientation !== 1;
  const orientedBuffer = needsExifRotate ? await sharp(inputBuffer).rotate().toBuffer() : inputBuffer;
  const metadata = needsExifRotate ? await sharp(orientedBuffer).metadata() : rawMeta;
  const opaque = await detectIsOpaqueProductImage(orientedBuffer, metadata);

  let background: string | undefined;
  let preparedBuffer = orientedBuffer;

  if (opaque) {
    background = await sampleFourCornerBackgroundHex(orientedBuffer, metadata);
  } else {
    try {
      preparedBuffer = await sharp(orientedBuffer).trim().toBuffer();
    } catch {
      preparedBuffer = orientedBuffer;
    }
  }

  const processed = await sharp(preparedBuffer)
    .resize(maxDimension, maxDimension, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: webpQuality, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  const sha256 = createHash("sha256").update(processed.data).digest("hex");

  return {
    webpBuffer: processed.data,
    width: processed.info.width,
    height: processed.info.height,
    opaque,
    ...(background !== undefined ? { background } : {}),
    sha256,
  };
}

export interface OptimizedImageResult {
  readonly filename: string;
  readonly filePath: string;
  readonly width: number;
  readonly height: number;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly opaque: boolean;
  readonly background?: string;
}

export async function optimizeEquipmentImage(
  inputBuffer: Buffer,
  slug: string,
  outputDir: string,
  maxDimension = DEFAULT_PRODUCT_MAX_DIMENSION,
): Promise<OptimizedImageResult> {
  await mkdir(outputDir, { recursive: true });
  const processed = await processProductImageBuffer(inputBuffer, { maxDimension });
  const shortHash = processed.sha256.slice(0, 10);
  const filename = `${slug}-${shortHash}.webp`;
  const filePath = join(outputDir, filename);
  await writeFile(filePath, processed.webpBuffer);

  return {
    filename,
    filePath,
    width: processed.width,
    height: processed.height,
    sizeBytes: processed.webpBuffer.byteLength,
    sha256: processed.sha256,
    opaque: processed.opaque,
    ...(processed.background !== undefined ? { background: processed.background } : {}),
  };
}

export interface ExportProductImagesOptions {
  readonly items: readonly CatalogItem[];
  readonly assets: readonly StoredAsset[];
  readonly workspaceRoot: string;
  readonly mediaDir: string;
  readonly outputDir: string;
  readonly publicPrefix?: string;
  readonly maxDimension?: number;
  readonly webpQuality?: number;
}

export interface ProductImageExportReport {
  readonly outputDir: string;
  readonly exportedCount: number;
  readonly removedOrphanCount: number;
  readonly totalBytes: number;
  readonly missingSlugs: readonly string[];
  readonly imageBySlug: ReadonlyMap<string, ProductImageMeta>;
}

function resolveProductSourceFile(
  item: CatalogItem,
  assetsByKey: ReadonlyMap<string, StoredAsset>,
  workspaceRoot: string,
  mediaItemsDir: string,
): string | null {
  const candidateKeys = [...(item.imageKey !== undefined ? [item.imageKey] : []), `item:${item.slug}:main`];
  for (const key of candidateKeys) {
    const asset = assetsByKey.get(key);
    if (asset !== undefined) {
      const resolved = resolveAssetDiskPath(asset.localPath, workspaceRoot);
      if (existsSync(resolved)) {
        return resolved;
      }
    }
  }
  if (existsSync(mediaItemsDir)) {
    return findFirstExistingWithExtensions(mediaItemsDir, item.slug, PRODUCT_IMAGE_EXTENSIONS);
  }
  return null;
}

export async function exportProductImages(options: ExportProductImagesOptions): Promise<ProductImageExportReport> {
  const publicPrefix = (options.publicPrefix ?? "/catalog-images").replace(/\/+$/, "");
  const assetsByKey = new Map<string, StoredAsset>(options.assets.map((asset) => [asset.assetKey, asset]));
  const mediaItemsDir = join(options.mediaDir, "items");

  const activeFileNames = new Set<string>();
  const imageBySlug = new Map<string, ProductImageMeta>();
  const missingSlugs: string[] = [];
  let totalBytes = 0;

  await mkdir(options.outputDir, { recursive: true });

  await mapWithConcurrency(options.items, 8, async (item) => {
    const sourcePath = resolveProductSourceFile(item, assetsByKey, options.workspaceRoot, mediaItemsDir);
    if (sourcePath === null) {
      missingSlugs.push(item.slug);
      return;
    }

    const sourceBytes = await readFile(sourcePath);
    const processed = await processProductImageBuffer(sourceBytes, {
      ...(options.maxDimension !== undefined ? { maxDimension: options.maxDimension } : {}),
      ...(options.webpQuality !== undefined ? { webpQuality: options.webpQuality } : {}),
    });

    const shortHash = processed.sha256.slice(0, 10);
    const filename = `${item.slug}-${shortHash}.webp`;
    const filePath = join(options.outputDir, filename);
    await writeFile(filePath, processed.webpBuffer);

    activeFileNames.add(filename);
    totalBytes += processed.webpBuffer.byteLength;
    imageBySlug.set(item.slug, {
      src: `${publicPrefix}/${filename}`,
      width: processed.width,
      height: processed.height,
      opaque: processed.opaque,
      ...(processed.background !== undefined ? { background: processed.background } : {}),
    });
  });

  const removedOrphanCount = await cleanupOrphanWebpFiles(options.outputDir, activeFileNames);

  return {
    outputDir: options.outputDir,
    exportedCount: imageBySlug.size,
    removedOrphanCount,
    totalBytes,
    missingSlugs,
    imageBySlug,
  };
}

/**
 * Detect whether a brand mark sits on an opaque white/light canvas (e.g., white-background PNG/JPG
 * or rounded-corner apple-touch-icon). Those marks must be classified as "dark" tone so they render
 * on the light `--tile` background (and multiply cleanly in dark mode) instead of sitting inside a
 * dark `--tile-inverse` box.
 */
export function hasOpaqueLightBackground(rgba: Uint8Array | Buffer, width: number, height: number): boolean {
  if (width <= 0 || height <= 0) {
    return false;
  }

  const sampleCorners = (coords: readonly (readonly [number, number])[]): { alpha: number; lum: number } => {
    let alphaSum = 0;
    let lumSum = 0;
    for (const [x, y] of coords) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      const a = rgba[idx + 3] ?? 0;
      alphaSum += a;
      lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    return { alpha: alphaSum / coords.length, lum: lumSum / coords.length };
  };

  const exact = sampleCorners([
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ]);
  if (exact.alpha > 200 && exact.lum > 180) {
    return true;
  }

  if (width >= 24 && height >= 24) {
    let opaquePixels = 0;
    const totalPixels = width * height;
    for (let i = 3; i < rgba.length; i += 4) {
      if ((rgba[i] ?? 0) > 200) {
        opaquePixels += 1;
      }
    }
    const opaqueRatio = opaquePixels / totalPixels;
    if (opaqueRatio >= 0.95) {
      const insetX = Math.max(1, Math.min(6, Math.floor(width * 0.08)));
      const insetY = Math.max(1, Math.min(6, Math.floor(height * 0.08)));
      const inset = sampleCorners([
        [insetX, insetY],
        [width - 1 - insetX, insetY],
        [insetX, height - 1 - insetY],
        [width - 1 - insetX, height - 1 - insetY],
      ]);
      if (inset.alpha > 200 && inset.lum > 180) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Inspect visible non-transparent RGBA pixels to decide whether a brand mark is
 * light (white/pale logo -> needs dark tile) or dark (needs light tile).
 */
export function detectBrandMarkTone(rgba: Uint8Array | Buffer): "light" | "dark" {
  let luminanceSum = 0;
  let visibleCount = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const alpha = rgba[i + 3] ?? 0;
    if (alpha <= 128) {
      continue;
    }
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    luminanceSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    visibleCount += 1;
  }
  return visibleCount > 0 && luminanceSum / visibleCount / 255 > BRAND_LIGHT_TONE_THRESHOLD ? "light" : "dark";
}

function isSvgSource(buffer: Buffer, filePath?: string, mimeType?: string): boolean {
  if (mimeType === "image/svg+xml") {
    return true;
  }
  if (filePath !== undefined && extname(filePath).toLowerCase() === ".svg") {
    return true;
  }
  const head = buffer.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
  return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

export interface ProcessedBrandMark {
  readonly webpBuffer: Buffer;
  readonly width: number;
  readonly height: number;
  readonly tone: "light" | "dark";
}

export async function processBrandMarkBuffer(
  inputBuffer: Buffer,
  role: "logo" | "icon",
  options: { readonly filePath?: string; readonly mimeType?: string } = {},
): Promise<ProcessedBrandMark> {
  const vector = isSvgSource(inputBuffer, options.filePath, options.mimeType);
  const base = sharp(inputBuffer, vector ? { density: 300 } : {}).ensureAlpha();

  // Inspect pre-trim / pre-letterbox source corners so opaque white-background marks
  // (including rounded-corner icons) are never misclassified as transparent white logos.
  const sourceProbe = await base
    .clone()
    .resize(256, 256, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const opaqueLightBg = hasOpaqueLightBackground(sourceProbe.data, sourceProbe.info.width, sourceProbe.info.height);

  let shaped: ReturnType<typeof sharp>;
  if (role === "logo") {
    let trimmedPng: Buffer;
    try {
      trimmedPng = await (opaqueLightBg ? base.clone().trim({ threshold: 20 }) : base.clone().trim()).png().toBuffer();
    } catch {
      trimmedPng = await base.clone().png().toBuffer();
    }
    shaped = sharp(trimmedPng).resize(BRAND_LOGO_BOX.width, BRAND_LOGO_BOX.height, {
      fit: "inside",
      withoutEnlargement: !vector,
    });
  } else {
    shaped = base.clone().resize(BRAND_ICON_SIZE, BRAND_ICON_SIZE, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }

  const pngBuffer = await shaped.png().toBuffer();
  const rawRgba = await sharp(pngBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const tone = opaqueLightBg ? "dark" : detectBrandMarkTone(rawRgba.data);
  const webp = await sharp(pngBuffer).webp({ lossless: true }).toBuffer({ resolveWithObject: true });

  return {
    webpBuffer: webp.data,
    width: webp.info.width,
    height: webp.info.height,
    tone,
  };
}

export interface ExportBrandMarksOptions {
  readonly brands: readonly Brand[];
  readonly assets: readonly StoredAsset[];
  readonly workspaceRoot: string;
  readonly mediaDir: string;
  readonly outputDir: string;
  readonly publicPrefix?: string;
}

export interface BrandMarkExportReport {
  readonly outputDir: string;
  readonly exportedCount: number;
  readonly removedOrphanCount: number;
  readonly totalBytes: number;
  readonly brandsWithMarks: number;
  readonly marksBySlug: ReadonlyMap<string, { readonly logo?: BrandMark; readonly icon?: BrandMark }>;
}

function resolveBrandMarkSourceFile(
  brandSlug: string,
  role: "logo" | "icon",
  assetsByKey: ReadonlyMap<string, StoredAsset>,
  workspaceRoot: string,
  mediaBrandsDir: string,
): { readonly filePath: string; readonly mimeType?: string } | null {
  const asset = assetsByKey.get(`brand:${brandSlug}:${role}`);
  if (asset !== undefined) {
    const resolved = resolveAssetDiskPath(asset.localPath, workspaceRoot);
    if (existsSync(resolved)) {
      return { filePath: resolved, mimeType: asset.mimeType };
    }
  }
  if (existsSync(mediaBrandsDir)) {
    const fallback = findFirstExistingWithExtensions(mediaBrandsDir, `${brandSlug}-${role}`, BRAND_MARK_EXTENSIONS);
    if (fallback !== null) {
      return { filePath: fallback };
    }
  }
  return null;
}

export async function exportBrandMarks(options: ExportBrandMarksOptions): Promise<BrandMarkExportReport> {
  const publicPrefix = (options.publicPrefix ?? "/brand-marks").replace(/\/+$/, "");
  const assetsByKey = new Map<string, StoredAsset>(options.assets.map((asset) => [asset.assetKey, asset]));
  const mediaBrandsDir = join(options.mediaDir, "brands");

  const activeFileNames = new Set<string>();
  const marksBySlug = new Map<string, { readonly logo?: BrandMark; readonly icon?: BrandMark }>();
  let exportedCount = 0;
  let totalBytes = 0;

  await mkdir(options.outputDir, { recursive: true });

  await mapWithConcurrency(options.brands, 8, async (brand) => {
    let logo: BrandMark | undefined;
    let icon: BrandMark | undefined;

    for (const role of ["logo", "icon"] as const) {
      const source = resolveBrandMarkSourceFile(brand.slug, role, assetsByKey, options.workspaceRoot, mediaBrandsDir);
      if (source === null) {
        continue;
      }
      const sourceBytes = await readFile(source.filePath);
      const processed = await processBrandMarkBuffer(sourceBytes, role, {
        filePath: source.filePath,
        ...(source.mimeType !== undefined ? { mimeType: source.mimeType } : {}),
      });
      const filename = `${brand.slug}-${role}.webp`;
      const destPath = join(options.outputDir, filename);
      await writeFile(destPath, processed.webpBuffer);

      activeFileNames.add(filename);
      exportedCount += 1;
      totalBytes += processed.webpBuffer.byteLength;

      const mark: BrandMark = {
        src: `${publicPrefix}/${filename}`,
        width: processed.width,
        height: processed.height,
        tone: processed.tone,
      };
      if (role === "logo") {
        logo = mark;
      } else {
        icon = mark;
      }
    }

    if (logo !== undefined || icon !== undefined) {
      marksBySlug.set(brand.slug, {
        ...(logo !== undefined ? { logo } : {}),
        ...(icon !== undefined ? { icon } : {}),
      });
    }
  });

  const removedOrphanCount = await cleanupOrphanWebpFiles(options.outputDir, activeFileNames);

  return {
    outputDir: options.outputDir,
    exportedCount,
    removedOrphanCount,
    totalBytes,
    brandsWithMarks: marksBySlug.size,
    marksBySlug,
  };
}
