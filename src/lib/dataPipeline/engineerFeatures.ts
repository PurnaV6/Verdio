import type { RawRow } from "../../types/dataPipeline";
import type { SemanticIndex } from "../../types/semantic";
import { parseStrictDate, dayOfWeek, type DateOrder } from "./dateParsing";
import type { EngineeredRow, EngineeredDataset, FeatureDefinition } from "../../types/features";
import { parseAmount } from "./profileDataset";

/* ================================================================
   VERDIO — Stage 7: Adaptive Feature Engineering
   Every derived feature is gated on the source columns actually
   being present with reasonable confidence — nothing here assumes a
   fixed retail schema. Feature names are fixed (__year, __monthKey,
   etc.) so downstream stages don't need to know the original header.
   ================================================================ */

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const idx = (sorted.length - 1) * q;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** `dateOrder` is the date column's order in the file as uploaded: a date cleaning could not convert is still raw text here. */
export function engineerFeatures(rows: RawRow[], index: SemanticIndex, dateOrder: DateOrder): EngineeredDataset {
  const addedFeatures: FeatureDefinition[] = [];
  const working: EngineeredRow[] = rows.map(r => ({ ...r }));
  if (!working.length) return { rows: working, addedFeatures };

  const dateCol     = index.best('date');
  const priceCol     = index.best('price');
  const qtyCol       = index.best('quantity');
  const revenueCol   = index.best('revenue');
  const costCol      = index.best('cost');

  /* ── 1. Date parts ── */
  if (dateCol) {
    let converted = 0;
    for (const row of working) {
      const raw = String(row[dateCol.columnName] ?? '');
      const d = raw ? parseStrictDate(raw, dateOrder) : null;
      if (!d) continue;
      row['__year']       = d.year;
      row['__month']      = d.month;
      row['__monthLabel'] = `${MONTH_LABELS[d.month - 1]} ${String(d.year).slice(-2)}`;
      row['__dayOfWeek']  = dayOfWeek(d);
      row['__quarter']    = Math.floor((d.month - 1) / 3) + 1;
      row['__monthKey']   = `${d.year}-${String(d.month).padStart(2, '0')}`;
      converted++;
    }
    if (converted > 0) {
      addedFeatures.push({
        name: '__year, __month, __monthLabel, __dayOfWeek, __quarter, __monthKey',
        kind: 'date_part', sourceColumns: [dateCol.columnName],
        description: `Derived calendar parts from "${dateCol.columnName}" for ${converted} row(s).`,
      });
    }
  }

  /* ── 2. Transaction total = price × quantity, only if no revenue column already exists ── */
  if (priceCol && qtyCol && !revenueCol) {
    let computed = 0;
    for (const row of working) {
      const p = parseAmount(row[priceCol.columnName]);
      const q = parseAmount(row[qtyCol.columnName]);
      if (p === null || q === null) continue;
      row['__transactionValue'] = Math.round(p * q * 100) / 100;
      computed++;
    }
    if (computed > 0) {
      addedFeatures.push({
        name: '__transactionValue', kind: 'total',
        sourceColumns: [priceCol.columnName, qtyCol.columnName],
        description: `Computed "${priceCol.columnName}" × "${qtyCol.columnName}" for ${computed} row(s), as no revenue/total column was present.`,
      });
    }
  }

  /* ── 3. Margin = revenue − cost, only if both exist ── */
  const moneyCol = revenueCol || priceCol;
  if (moneyCol && costCol) {
    let computed = 0;
    for (const row of working) {
      const rev = parseAmount(row[moneyCol.columnName]);
      const cost = parseAmount(row[costCol.columnName]);
      if (rev === null || cost === null) continue; // a blank cost is not a cost of 0, so no margin is invented
      row['__margin'] = Math.round((rev - cost) * 100) / 100;
      row['__marginPct'] = rev !== 0 ? Math.round(((rev - cost) / rev) * 1000) / 10 : 0;
      computed++;
    }
    if (computed > 0) {
      addedFeatures.push({
        name: '__margin, __marginPct', kind: 'difference',
        sourceColumns: [moneyCol.columnName, costCol.columnName],
        description: `Computed margin as "${moneyCol.columnName}" − "${costCol.columnName}" for ${computed} row(s).`,
      });
    }
  }

  /* ── 4. Band the primary numeric measure into Low/Medium/High/Very High quartiles ── */
  const primaryMeasure = revenueCol || priceCol || qtyCol;
  const primaryKey = (primaryMeasure && !working.some(r => r['__transactionValue'] !== undefined)) ? primaryMeasure.columnName : (working.some(r => r['__transactionValue'] !== undefined) ? '__transactionValue' : primaryMeasure?.columnName);

  if (primaryKey) {
    const nums = working.map(r => parseAmount(r[primaryKey])).filter((v): v is number => v !== null).sort((a, b) => a - b);
    if (nums.length >= 8) {
      const q1 = quantile(nums, 0.25), q2 = quantile(nums, 0.5), q3 = quantile(nums, 0.75);
      let banded = 0;
      for (const row of working) {
        const v = parseAmount(row[primaryKey]);
        if (v === null) continue;
        row['__band'] = v <= q1 ? 'Low' : v <= q2 ? 'Medium' : v <= q3 ? 'High' : 'Very High';
        banded++;
      }
      if (banded > 0) {
        addedFeatures.push({
          name: '__band', kind: 'band', sourceColumns: [primaryKey],
          description: `Bucketed "${primaryKey}" into Low/Medium/High/Very High quartile bands for ${banded} row(s).`,
        });
      }
    }
  }

  return { rows: working, addedFeatures };
}
