import type { RateUnit } from "./types";

export function money(n: number): string {
  return `$${Number(n) % 1 ? Number(n).toFixed(2) : Number(n)}`;
}

export function rateLabel(rate: number, unit: RateUnit): string {
  return `${money(rate)} / ${unit === "hour" ? "hour" : "visit"}`;
}
