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

/** Full صناديق only (floor) — leftover becomes قطعة. */
export function sandouqCountFromM2(m2: number, sandouqM2: number): number {
  const box = Number(sandouqM2) || 0;
  const area = Number(m2) || 0;
  if (box <= 0 || area <= 0) return 0;
  return Math.floor(area / box + 1e-9);
}

export interface CeramicPreparationBreakdown {
  orderedM2: number;
  tabliyaCount: number;
  tabliyaM2: number;
  sandouqCount: number;
  sandouqM2: number;
  pieceCount: number;
  pieceAreaM2: number;
}

/**
 * Warehouse prep from ordered m² (as entered — no round-up).
 * طبلية → صندوق → قطعة remainder.
 */
export function calculateCeramicPreparation(
  orderedM2: number,
  tabliyaM2: number,
  sandouqM2: number,
  pieceAreaM2: number,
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
  if (safeSandouqM2 > 0) {
    sandouqCount = Math.floor(remaining / safeSandouqM2 + 1e-9);
    remaining = Number((remaining - sandouqCount * safeSandouqM2).toFixed(2));
  }

  let pieceCount = 0;
  const safePieceArea = Number(pieceAreaM2) || 0;
  if (safePieceArea > 0 && remaining > 0.001) {
    pieceCount = Math.ceil(remaining / safePieceArea - 1e-9);
  } else if (remaining > 0.001 && safePieceArea <= 0) {
    // No piece size — keep remainder visible as 1 "unit" of leftover m²
    pieceCount = 0;
  }

  return {
    orderedM2: Number((Number(orderedM2) || 0).toFixed(2)),
    tabliyaCount,
    tabliyaM2: safeTabliyaM2,
    sandouqCount,
    sandouqM2: safeSandouqM2,
    pieceCount,
    pieceAreaM2: safePieceArea,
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
  if (breakdown.pieceCount > 0) {
    const pieceM2 = Number(
      (breakdown.pieceCount * breakdown.pieceAreaM2).toFixed(2),
    );
    parts.push(`${breakdown.pieceCount} قطعة (${pieceM2.toFixed(2)} م²)`);
  }

  if (parts.length === 0) {
    return `${breakdown.orderedM2.toFixed(2)} م²`;
  }

  return parts.join(" + ");
}

/**
 * عدد الصناديق label: full boxes + leftover pieces.
 * Examples: "6", "6 + 2 قطع", "2 قطع"
 */
export function formatSandouqCountLabel(
  orderedM2: number,
  sandouqM2: number,
  pieceAreaM2: number,
): string {
  const area = Number(orderedM2) || 0;
  const box = Number(sandouqM2) || 0;
  const piece = Number(pieceAreaM2) || 0;
  if (area <= 0) return "-";

  let sandouqCount = 0;
  let remaining = area;

  if (box > 0) {
    sandouqCount = Math.floor(remaining / box + 1e-9);
    remaining = Number((remaining - sandouqCount * box).toFixed(2));
  }

  let pieceCount = 0;
  if (piece > 0 && remaining > 0.001) {
    pieceCount = Math.ceil(remaining / piece - 1e-9);
  }

  if (sandouqCount > 0 && pieceCount > 0) {
    return `${sandouqCount} + ${pieceCount} قطع`;
  }
  if (sandouqCount > 0) {
    return String(sandouqCount);
  }
  if (pieceCount > 0) {
    return `${pieceCount} قطع`;
  }
  return "-";
}

export function formatCeramicDimensions(width: number, height: number): string {
  return `${Number(width) || 0}×${Number(height) || 0} سم`;
}

export function cartItemKey(itemType: string, itemId: number): string {
  return `${itemType}-${itemId}`;
}

/** Allow typing decimals while editing; empty string stays empty. */
export function sanitizeCeramicQtyDraft(raw: string): string {
  const cleaned = String(raw ?? "").replace(/[^\d.]/g, "");
  if (cleaned === "") return "";

  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;

  return (
    cleaned.slice(0, firstDot + 1) +
    cleaned.slice(firstDot + 1).replace(/\./g, "")
  );
}
