/** Classic piece area in m² from width×height (cm). */
export function getPieceAreaM2(width: number, height: number): number {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) return 0;
  return Number(((w * h) / 10000).toFixed(4));
}

/**
 * Linear meters covered by one piece when meter_by_height is enabled.
 * height 50cm → 0.5 m/piece → 2 pieces = 1 meter.
 */
export function getPieceLinearMeter(height: number): number {
  const h = Number(height) || 0;
  if (h <= 0) return 0;
  return Number((h / 100).toFixed(4));
}

/**
 * Meter coverage of one piece:
 * - meter_by_height=true  → height_cm / 100 (linear meter)
 * - meter_by_height=false → (width×height)/10000 (m²)
 */
export function getPieceCoverageMeters(
  width: number,
  height: number,
  meterByHeight = false,
): number {
  if (meterByHeight) {
    return getPieceLinearMeter(height);
  }
  return getPieceAreaM2(width, height);
}

/** How many pieces make 1 meter when using height-based mode. */
export function getPiecesPerLinearMeter(height: number): number {
  const perPiece = getPieceLinearMeter(height);
  if (perPiece <= 0) return 0;
  return Number((1 / perPiece).toFixed(4));
}

export function getCeramicMeterUnitLabel(meterByHeight?: boolean): string {
  return meterByHeight ? "م طولي" : "م²";
}

export function getCeramicPriceUnitLabel(meterByHeight?: boolean): string {
  return meterByHeight ? "للمتر الطولي" : "للمتر²";
}

/** m²/م per صندوق — uses stored value; falls back to piece coverage if empty. */
export function getEffectiveSandouqM2(
  width: number,
  height: number,
  sandouqM2?: number,
  meterByHeight = false,
): number {
  const stored = Number(sandouqM2) || 0;
  if (stored > 0) return stored;
  return getPieceCoverageMeters(width, height, meterByHeight);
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
  meterByHeight?: boolean;
}

/**
 * Warehouse prep from ordered meters (as entered — no round-up).
 * طبلية → صندوق → قطعة remainder.
 */
export function calculateCeramicPreparation(
  orderedM2: number,
  tabliyaM2: number,
  sandouqM2: number,
  pieceAreaM2: number,
  meterByHeight = false,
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
    meterByHeight,
  };
}

export function formatCeramicPreparation(
  breakdown: CeramicPreparationBreakdown,
): string {
  const unit = getCeramicMeterUnitLabel(breakdown.meterByHeight);
  const parts: string[] = [];

  if (breakdown.tabliyaCount > 0) {
    parts.push(
      `${breakdown.tabliyaCount} طبلية (${(breakdown.tabliyaCount * breakdown.tabliyaM2).toFixed(2)} ${unit})`,
    );
  }
  if (breakdown.sandouqCount > 0) {
    parts.push(
      `${breakdown.sandouqCount} صندوق (${(breakdown.sandouqCount * breakdown.sandouqM2).toFixed(2)} ${unit})`,
    );
  }
  if (breakdown.pieceCount > 0) {
    const pieceM2 = Number(
      (breakdown.pieceCount * breakdown.pieceAreaM2).toFixed(2),
    );
    parts.push(`${breakdown.pieceCount} قطعة (${pieceM2.toFixed(2)} ${unit})`);
  }

  if (parts.length === 0) {
    return `${breakdown.orderedM2.toFixed(2)} ${unit}`;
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

export function formatMeterByHeightHint(height: number): string {
  const h = Number(height) || 0;
  if (h <= 0) return "";
  const perPiece = getPieceLinearMeter(h);
  const piecesPerMeter = getPiecesPerLinearMeter(h);
  return `كل قطعة = ${perPiece.toFixed(2)} م طولي — كل ${piecesPerMeter.toFixed(2)} قطعة ≈ 1 متر`;
}

export function cartItemKey(itemType: string, itemId: number): string {
  return `${itemType}-${itemId}`;
}

/** Sum ceramic stock quantities (already stored as meters). */
export function sumCeramicStockMeters(
  items: Array<{ quantity?: number | string; meter_by_height?: boolean }>,
): {
  total: number;
  m2: number;
  linear: number;
  products: number;
} {
  let total = 0;
  let m2 = 0;
  let linear = 0;

  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    total += qty;
    if (Boolean(item.meter_by_height)) {
      linear += qty;
    } else {
      m2 += qty;
    }
  }

  return {
    total: Number(total.toFixed(2)),
    m2: Number(m2.toFixed(2)),
    linear: Number(linear.toFixed(2)),
    products: items.length,
  };
}

export function formatCeramicStockMetersSummary(stock: {
  total: number;
  m2: number;
  linear: number;
}): string {
  const parts: string[] = [];
  if (stock.m2 > 0) parts.push(`${stock.m2.toFixed(2)} م²`);
  if (stock.linear > 0) parts.push(`${stock.linear.toFixed(2)} م طولي`);
  if (parts.length === 0) return "0.00 م²";
  return parts.join(" + ");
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
