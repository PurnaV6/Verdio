import { describe, expect, it } from "vitest";
import { generateExecutiveReportHTML } from "./reportGenerator";

const PAYLOAD = '<img src=x onerror="alert(1)">';

function resultWith(text: string) {
  return {
    source: { fileName: `${text}.csv`, rowCount: 10 },
    profile: { columnCount: 3 },
    quality: { overallScore: 80, flags: [text] },
    capabilities: { available: [1], capabilities: [1, 2] },
    decision: {
      health: { total: 75 },
      risks: [{ level: 'high', title: text, desc: text }],
      recommendations: [{
        title: text, desc: text, urgency: 'immediate', effort: text, priorityScore: text,
        financialImpact: { estimatedValue: 1, rangeLow: 1, rangeHigh: 2, basis: text },
      }],
    },
    aiInsights: { executiveSummary: text },
    _vdeMeta: { totalValueAtRisk: 1, summary: text },
    _modelMeta: { forecast: { chosenModel: text, confidence: 0.5, reason: text } },
  };
}

describe('generateExecutiveReportHTML', () => {
  it('escapes file, risk, action and AI text so none of it becomes markup', () => {
    const html = generateExecutiveReportHTML(resultWith(PAYLOAD));
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });
});
