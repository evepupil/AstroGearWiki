export type UnitSystem = "metric" | "imperial";

export const MM_PER_INCH = 25.4;
export const LB_PER_KG = 2.20462262185;
export const ARCMIN_PER_DEG = 60;
export const ARCSEC_PER_DEG = 3600;

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function mmToIn(mm: number): number {
  return mm / MM_PER_INCH;
}

export function inToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb / LB_PER_KG;
}

export function degToArcmin(deg: number): number {
  return deg * ARCMIN_PER_DEG;
}

export function arcminToDeg(arcmin: number): number {
  return arcmin / ARCMIN_PER_DEG;
}

export function degToArcsec(deg: number): number {
  return deg * ARCSEC_PER_DEG;
}

export function arcsecToDeg(arcsec: number): number {
  return arcsec / ARCSEC_PER_DEG;
}

export function formatLength(mm: number, system: UnitSystem = "metric", decimals = 1): string {
  if (system === "imperial") {
    return `${roundTo(mmToIn(mm), decimals).toFixed(decimals)} in`;
  }
  return `${roundTo(mm, decimals).toFixed(decimals)} mm`;
}

export function formatWeight(kg: number, system: UnitSystem = "metric", decimals = 2): string {
  if (system === "imperial") {
    return `${roundTo(kgToLb(kg), decimals).toFixed(decimals)} lb`;
  }
  return `${roundTo(kg, decimals).toFixed(decimals)} kg`;
}

export function formatAngleDeg(deg: number, decimals = 2): string {
  const absDeg = Math.abs(deg);
  if (absDeg >= 1) {
    return `${roundTo(deg, decimals).toFixed(decimals)}°`;
  }
  const arcmin = degToArcmin(deg);
  if (Math.abs(arcmin) >= 1) {
    return `${roundTo(arcmin, 1).toFixed(1)}'`;
  }
  return `${roundTo(degToArcsec(deg), 1).toFixed(1)}"`;
}

export function formatDms(deg: number): string {
  const sign = deg < 0 ? "-" : "";
  const totalArcsec = Math.round(Math.abs(deg) * ARCSEC_PER_DEG);
  const d = Math.floor(totalArcsec / ARCSEC_PER_DEG);
  const remainingAfterDeg = totalArcsec % ARCSEC_PER_DEG;
  const m = Math.floor(remainingAfterDeg / 60);
  const s = remainingAfterDeg % 60;
  return `${sign}${String(d)}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}"`;
}
