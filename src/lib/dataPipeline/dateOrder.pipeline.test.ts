import { describe, expect, it } from "vitest";
import { buildStory } from "../story";
import { demoResult, expectHealthy, resultFromCsv } from "../story/testkit";
import { runDataPipeline } from "./runDataPipeline";
import type { PipelineResult } from "../../types/pipeline";

/* Day/month order is settled for a whole column, so one UK file cannot have 13/04 in April and 05/04 in May.
   Every check goes through the real pipeline. */

const pad = (n: number) => String(n).padStart(2, "0");
const uk = (day: number, month: number) => `${pad(day)}/${pad(month)}/2025`;
const us = (day: number, month: number) => `${pad(month)}/${pad(day)}/2025`;
const sales = (dates: string[]) => ["Order ID,Order Date,Revenue", ...dates.map((d, i) => `O-${i + 1},${d},${100 + i}`)].join("\n");
const months = (r: PipelineResult) => [...new Set(r.engineeredRows.map(row => row["__monthKey"]))].sort();
const reading = (r: PipelineResult, column = "Order Date") => r.cleaning.dateReadings?.find(d => d.column === column);
const triggers = (r: PipelineResult) => r.datasetStatus!.triggers.map(t => t.id);
const days = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe("the file's own dates show the order", () => {
  it("keeps every date of a UK April in April", async () => {
    const r = await resultFromCsv(sales(days(28).map(d => uk(d, 4))));
    expect(months(r)).toEqual(["2025-04"]);
    expect(reading(r)).toMatchObject({ order: "dmy", basis: "column", ambiguous: 11, dayFirst: 16, monthFirst: 0 });
    expect(r.datasetStatus?.status).toBe("ready");
  });

  it("still reads a US file month first", async () => {
    const r = await resultFromCsv(sales(days(28).map(d => us(d, 4))));
    expect(months(r)).toEqual(["2025-04"]);
    expect(reading(r)).toMatchObject({ order: "mdy", basis: "column" });
    expect(r.datasetStatus?.status).toBe("ready");
  });

  it("uses proof that comes after the first 500 rows", async () => {
    const r = await resultFromCsv(sales([...Array.from({ length: 600 }, (_, i) => us((i % 12) + 1, 4)), us(25, 4)]));
    expect(months(r)).toEqual(["2025-04"]);
  });

  it("uses proof that sits only in a row left out of sales, for a messy column mapped to Date by hand", async () => {
    const lines = days(12).flatMap(d => [`O-${d},${us(d, 4)},10`, `P-${d},to follow,10`]);
    const csv = ["Ref,When,Revenue", ...lines, `Z-1,${us(25, 4)},0`].join("\n");
    const out = await runDataPipeline(new File([csv], "messy.csv", { type: "text/csv" }), { When: "date" });
    if (!out.ok) throw new Error(out.error);
    expect(out.result.cleaning.rowsExcluded?.zero_revenue).toBe(1);
    expect(out.result.profile.columns.find(c => c.name === "When")?.inferredType).toBe("string");
    expect([...new Set(out.result.engineeredRows.map(row => row["__monthKey"]).filter(Boolean))]).toEqual(["2025-04"]);
  });
});

describe("nothing shows the order", () => {
  it("assumes UK day first and says so, without touching the scores", async () => {
    const r = await resultFromCsv(sales(days(12).map(d => uk(d, 4))));
    expect(months(r)).toEqual(["2025-04"]);
    expect(reading(r)).toMatchObject({ order: "dmy", basis: "assumed", ambiguous: 11 });
    expect(r.datasetStatus?.status).toBe("caveats");
    expect(triggers(r)).toContain("date_order_assumed");
    expect(r.datasetStatus?.reasons.join(" ")).toContain("day first, the UK way (11 of 12 rows)");
    const clear = await resultFromCsv(sales(days(12).map(d => uk(d + 12, 4)))); // the same sales on days that can only be read one way
    expect(clear.datasetStatus?.status).toBe("ready");
    expect(r.quality.overallScore).toBe(clear.quality.overallScore);
    expect(r.decision.health.total).toBe(clear.decision.health.total);
  });

  it("passes the story number check", async () => {
    const r = await resultFromCsv(sales(days(12).flatMap(m => days(3).map(d => uk(d, m)))));
    expect(triggers(r)).toContain("date_order_assumed");
    for (const page of ["overview", "quality"] as const) expectHealthy(buildStory(page, r), page);
  });
});

describe("a column that mixes both orders", () => {
  it("follows the majority, keeps the clear dates as they are and says so", async () => {
    const r = await resultFromCsv(sales([...days(28).map(d => uk(d, 4)), us(25, 6)]));
    expect(months(r)).toEqual(["2025-04", "2025-06"]);
    expect(reading(r)).toMatchObject({ order: "dmy", basis: "majority", monthFirst: 1 });
    expect(triggers(r)).toContain("date_order_mixed");
  });

  it("follows a month-first majority too", async () => {
    const r = await resultFromCsv(sales([...days(28).map(d => us(d, 4)), uk(25, 6)]));
    expect(months(r)).toEqual(["2025-04", "2025-06"]);
  });
});

describe("a second date column", () => {
  const file = (delivery: (d: number) => string, invoice?: (d: number) => string) => [
    `Order ID,Order Date,Revenue,Delivery Date${invoice ? ",Invoice Date" : ""}`,
    ...days(28).map(d => `O-${d},${us(d, 4)},100,${delivery((d % 11) + 1)}${invoice ? `,${invoice(d)}` : ""}`),
  ].join("\n");

  it("takes the order the file's other dates show", async () => {
    const r = await resultFromCsv(file(d => us(d, 5)));
    expect(reading(r, "Delivery Date")).toMatchObject({ order: "mdy", basis: "other_column" });
    expect(r.engineeredRows.every(row => String(row["Delivery Date"]).startsWith("2025-05"))).toBe(true);
  });

  it("falls back to day first when the others disagree", async () => {
    const r = await resultFromCsv(file(d => uk(d, 5), d => uk(d, 4)));
    expect(reading(r, "Delivery Date")).toMatchObject({ order: "dmy", basis: "assumed" });
  });
});

describe("files with no unclear dates", () => {
  it("record nothing for the demo", async () => {
    const r = await demoResult();
    expect(r.cleaning.dateReadings).toBeUndefined();
    expect(r.datasetStatus?.status).toBe("ready");
  });
});
