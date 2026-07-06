import type { TemplateData } from "../types/pdf.types";

/**
 * Per-template data transformers — derived values (line totals, tax,
 * chart percentages) are computed here so templates stay presentation-only.
 *
 * Register a transformer under the template name to enrich its data before
 * rendering. Templates without one receive the payload untouched.
 */

type Transformer = (data: TemplateData) => TemplateData;

interface InvoiceItem {
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const invoice: Transformer = (data) => {
  const rawItems = Array.isArray(data["items"]) ? (data["items"] as InvoiceItem[]) : [];

  const items = rawItems.map((item) => {
    const quantity = asNumber(item.quantity);
    const unitPrice = asNumber(item.unitPrice);
    return { ...item, quantity, unitPrice, lineTotal: quantity * unitPrice };
  });

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const discountPercent = asNumber(data["discountPercent"]);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const taxPercent = asNumber(data["taxPercent"]);
  const taxAmount = Math.round(((subtotal - discountAmount) * taxPercent) / 100);
  const total = subtotal - discountAmount + taxAmount;

  return { ...data, items, subtotal, discountPercent, discountAmount, taxPercent, taxAmount, total };
};

interface ChartPoint {
  label: string;
  value: number;
}

const CHART_MAX_SCORE = 140;

const report: Transformer = (data) => {
  const points = Array.isArray(data["chart"]) ? (data["chart"] as ChartPoint[]) : [];
  const chart = points.map((point) => ({
    ...point,
    percent: Math.min(100, Math.round((asNumber(point.value) / CHART_MAX_SCORE) * 100)),
  }));
  return { ...data, chart };
};

interface CambridgeSubject {
  name: string;
  percentage: number;
  components?: Array<{ name: string; grade: string }>;
}

interface CambridgeSlo {
  category: string;
  items: Array<{ name: string; rating?: number }>;
}

const SLO_SCALE_STEPS = 5;

/** Split a list into two stacked columns (left half first, remainder right). */
function splitColumns<T>(items: T[]): [T[], T[]] {
  const half = Math.ceil(items.length / 2);
  return [items.slice(0, half), items.slice(half)];
}

const cambridge: Transformer = (data) => {
  const subjects = Array.isArray(data["subjects"]) ? (data["subjects"] as CambridgeSubject[]) : [];
  const enriched = subjects.map((subject) => ({
    ...subject,
    hasComponents: (subject.components?.length ?? 0) > 0,
    rowspan: subject.components?.length ?? 0,
  }));

  const slos = Array.isArray(data["slos"]) ? (data["slos"] as CambridgeSlo[]) : [];
  const enrichedSlos = slos.map((slo) => ({
    ...slo,
    items: slo.items.map((item) => ({
      ...item,
      // Rating marks a position on the Rarely→Always scale; 0/undefined = unmarked.
      circles: Array.from({ length: SLO_SCALE_STEPS }, (_, i) => ({
        filled: (item.rating ?? 0) === i + 1,
      })),
    })),
  }));

  // The original layout aligns subjects pairwise (row N of the left column
  // starts and ends level with row N of the right column), so emit pairs and
  // let flexbox stretch both blocks to the tallest of the two.
  const [left, right] = splitColumns(enriched);
  const subjectPairs = left.map((subject, i) => {
    const pair = [subject];
    const counterpart = right[i];
    if (counterpart) pair.push(counterpart);
    return pair;
  });

  return {
    ...data,
    subjectPairs,
    sloColumns: splitColumns(enrichedSlos),
  };
};

const transformers: Record<string, Transformer> = { invoice, report, cambridge };

export function transformData(template: string, data: TemplateData): TemplateData {
  const transformer = transformers[template];
  return transformer ? transformer(data) : data;
}
