export function getPieceAreaM2(width: number, height: number): number {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) return 0;
  return Number(((w * h) / 10000).toFixed(4));
}

/** m² per صندوق — uses the value entered on the product; falls back to piece area if empty. */
export function getEffectiveSandouqM2(
  width: number,
  height: number,
  sandouqM2?: number,
): number {
  const stored = Number(sandouqM2) || 0;
  if (stored > 0) return stored;
  return getPieceAreaM2(width, height);
}

export function sandouqCountFromM2(m2: number, sandouqM2: number): number {
  const box = Number(sandouqM2) || 0;
  const area = Number(m2) || 0;
  if (box <= 0 || area <= 0) return 0;
  return Math.ceil(area / box - 1e-9);
}

/** Round requested m² up to full صندوق multiples. */
export function roundUpToSandouqM2(
  requestedM2: number,
  sandouqM2: number,
): number {
  const requested = Number(requestedM2) || 0;
  if (requested <= 0) return 0;
  const box = Number(sandouqM2) || 0;
  if (box <= 0) return Number(requested.toFixed(2));
  return Number((sandouqCountFromM2(requested, box) * box).toFixed(2));
}

export interface CeramicPreparationBreakdown {
  orderedM2: number;
  tabliyaCount: number;
  tabliyaM2: number;
  sandouqCount: number;
  sandouqM2: number;
}

export function calculateCeramicPreparation(
  orderedM2: number,
  tabliyaM2: number,
  sandouqM2: number,
): CeramicPreparationBreakdown {
  let remaining = Number((Number(orderedM2) || 0).toFixed(2));

  let tabliyaCount = 0;
  const safeTabliyaM2 = Number(tabliyaM2) || 0;
  if (safeTabliyaM2 > 0) {
    tabliyaCount = Math.floor(remaining / safeTabliyaM2 + 1e-9);
    remaining = Number((remaining - tabliyaCount * safeTabliyaM2).toFixed(2));
  }

  let sandouqCount = 0;
  const safeSandouqM2 = Number(sandouqM2) || 0;
  if (safeSandouqM2 > 0 && remaining > 0.001) {
    sandouqCount = sandouqCountFromM2(remaining, safeSandouqM2);
  }

  return {
    orderedM2: Number((Number(orderedM2) || 0).toFixed(2)),
    tabliyaCount,
    tabliyaM2: safeTabliyaM2,
    sandouqCount,
    sandouqM2: safeSandouqM2,
  };
}

export function formatCeramicPreparation(
  breakdown: CeramicPreparationBreakdown,
): string {
  const parts: string[] = [];

  if (breakdown.tabliyaCount > 0) {
    parts.push(
      `${breakdown.tabliyaCount} طبلية (${(breakdown.tabliyaCount * breakdown.tabliyaM2).toFixed(2)} م²)`,
    );
  }
  if (breakdown.sandouqCount > 0) {
    parts.push(
      `${breakdown.sandouqCount} صندوق (${(breakdown.sandouqCount * breakdown.sandouqM2).toFixed(2)} م²)`,
    );
  }

  if (parts.length === 0) {
    return `${breakdown.orderedM2.toFixed(2)} م²`;
  }

  return parts.join(" + ");
}

export function formatCeramicDimensions(width: number, height: number): string {
  return `${Number(width) || 0}×${Number(height) || 0} سم`;
}

export function cartItemKey(itemType: string, itemId: number): string {
  return `${itemType}-${itemId}`;
}
