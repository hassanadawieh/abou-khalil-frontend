export function getPieceAreaM2(width: number, height: number): number {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) return 0;
  return Number(((w * h) / 10000).toFixed(4));
}

export interface CeramicPreparationBreakdown {
  orderedM2: number;
  tabliyaCount: number;
  tabliyaM2: number;
  sandouqCount: number;
  sandouqM2: number;
  loosePieces: number;
  looseM2: number;
  pieceAreaM2: number;
}

export function calculateCeramicPreparation(
  orderedM2: number,
  tabliyaM2: number,
  sandouqM2: number,
  width: number,
  height: number,
): CeramicPreparationBreakdown {
  const pieceAreaM2 = getPieceAreaM2(width, height);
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

  let loosePieces = 0;
  if (pieceAreaM2 > 0 && remaining > 0.001) {
    loosePieces = Math.ceil(remaining / pieceAreaM2 - 1e-9);
  }

  const looseM2 = Number((loosePieces * pieceAreaM2).toFixed(2));

  return {
    orderedM2: Number((Number(orderedM2) || 0).toFixed(2)),
    tabliyaCount,
    tabliyaM2: safeTabliyaM2,
    sandouqCount,
    sandouqM2: safeSandouqM2,
    loosePieces,
    looseM2,
    pieceAreaM2,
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
  if (breakdown.loosePieces > 0) {
    parts.push(
      `${breakdown.loosePieces} قطعة (${breakdown.looseM2.toFixed(2)} م²)`,
    );
  }

  if (parts.length === 0) {
    return `${breakdown.orderedM2.toFixed(2)} م²`;
  }

  return parts.join(" + ");
}

export function formatCeramicDimensions(width: number, height: number): string {
  return `${Number(width) || 0}×${Number(height) || 0} سم (${getPieceAreaM2(width, height).toFixed(2)} م²/قطعة)`;
}
