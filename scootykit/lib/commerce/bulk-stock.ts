/**
 * Bulk stock update input: one "SKU, stock" pair per line, as typed or pasted from a spreadsheet
 * (comma, semicolon, tab or spaces between the two). A header line such as "sku,stock" is ignored.
 * Pure functions, shared by the server action and the unit tests.
 */

export const MAX_BULK_LINES = 500;
export const MAX_STOCK = 1_000_000;

export interface BulkStockLine {
  line: number;
  sku: string;
  stock: number;
}

export interface BulkStockParse {
  lines: BulkStockLine[];
  errors: { line: number; message: string }[];
}

/** Same comparison the database uses: case and outer spaces don't matter. */
export const skuKey = (sku: string) => sku.trim().toLowerCase();

export function parseBulkStock(text: string): BulkStockParse {
  const lines: BulkStockLine[] = [];
  const errors: BulkStockParse["errors"] = [];
  const seen = new Map<string, number>();
  const rows = text.replace(/\r\n?/g, "\n").split("\n");

  rows.forEach((raw, i) => {
    const line = i + 1;
    const row = raw.trim();
    if (!row || row.startsWith("#")) return;
    const parts = row.split(/\s*[,;\t]\s*|\s+/).filter(Boolean);
    if (line === 1 && parts.length >= 2 && /^sku$/i.test(parts[0]) && /^(stock|qty|quantity)$/i.test(parts[1])) return;
    if (parts.length !== 2) {
      errors.push({ line, message: `Line ${line}: write "SKU, stock" (found ${parts.length === 1 ? "one value" : `${parts.length} values`})` });
      return;
    }
    const [sku, stockText] = parts;
    if (sku.length > 64) {
      errors.push({ line, message: `Line ${line}: SKU is longer than 64 characters` });
      return;
    }
    // "1,200" never gets here: the comma splits it into two values, which is reported above, not guessed.
    const clean = stockText;
    if (!/^\d{1,7}$/.test(clean) || Number(clean) > MAX_STOCK) {
      errors.push({ line, message: `Line ${line}: stock for ${sku} must be a whole number from 0 to ${MAX_STOCK.toLocaleString("en-US")}` });
      return;
    }
    const key = skuKey(sku);
    const first = seen.get(key);
    if (first !== undefined) {
      errors.push({ line, message: `Line ${line}: ${sku} is already on line ${first}` });
      return;
    }
    seen.set(key, line);
    lines.push({ line, sku, stock: Number(clean) });
  });

  if (lines.length > MAX_BULK_LINES) {
    errors.push({ line: 0, message: `Update up to ${MAX_BULK_LINES} SKUs at a time (found ${lines.length}).` });
  }
  return { lines, errors };
}

export interface SkuTarget {
  productId: string;
  variantId: string | null;
  name: string;
  sku: string;
  stock: number;
  /** a product that has active options: its own SKU can't take a stock number */
  hasOptions: boolean;
}

export interface BulkStockMatch {
  line: number;
  sku: string;
  name: string;
  productId: string;
  variantId: string | null;
  current: number;
  next: number;
}

/** Matches parsed lines to products/options. Every problem is reported; nothing is guessed. */
export function matchBulkStock(parsed: BulkStockParse, targets: SkuTarget[]): { matches: BulkStockMatch[]; errors: string[] } {
  const bySku = new Map<string, SkuTarget[]>();
  for (const t of targets) {
    const k = skuKey(t.sku);
    bySku.set(k, [...(bySku.get(k) ?? []), t]);
  }
  const errors = parsed.errors.map((e) => e.message);
  const matches: BulkStockMatch[] = [];
  for (const l of parsed.lines) {
    const found = bySku.get(skuKey(l.sku)) ?? [];
    if (found.length === 0) errors.push(`Line ${l.line}: no product or option has SKU ${l.sku}`);
    else if (found.length > 1) errors.push(`Line ${l.line}: SKU ${l.sku} is shared by ${found.length} items. Give each its own SKU first`);
    else if (found[0].hasOptions && !found[0].variantId) errors.push(`Line ${l.line}: ${found[0].name} has options. Use each option's SKU instead`);
    else {
      const t = found[0];
      matches.push({ line: l.line, sku: t.sku, name: t.name, productId: t.productId, variantId: t.variantId, current: t.stock, next: l.stock });
    }
  }
  return { matches, errors };
}
