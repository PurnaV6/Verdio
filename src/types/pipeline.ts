import type { ParsedDataset, DatasetProfile, CleaningReport, DataQualityReport, CapabilityReport, ExcludedRow, ReturnRow, UndatedRows, DatasetStatus } from "./dataPipeline";
import type { SemanticResult } from "./semantic";
import type { EngineeredDataset, EngineeredRow } from "./features";
import type { StatisticsResult } from "./statistics";
import type { AnalysisCandidate } from "./analysis";
import type { MLResults } from "./ml";
import type { DecisionResult } from "./decision";
import type { AIInsights } from "./aiInsights";
import type { OrganizationContext } from "./organization";

/* ================================================================
   VERDIO — Pipeline Result (Stage 13 output)
   App.tsx receives one of these and acts only as a renderer.
   ================================================================ */

export interface PipelineResult {
  source:       { fileName: string; fileType: ParsedDataset['fileType']; rowCount: number };
  profile:      DatasetProfile;
  cleaning:     CleaningReport;
  semantics:    SemanticResult;
  quality:      DataQualityReport;       // scored on the file as uploaded (the raw rows and raw profile), so cleaning can never raise it
  capabilities: CapabilityReport;
  features:     EngineeredDataset['addedFeatures'];
  engineeredRows: EngineeredRow[];       // the rows that count toward sales; exposed so pages can compute on-demand breakdowns (e.g. full ranked tables)
  statistics:   StatisticsResult;
  analyses:     AnalysisCandidate[];     // ranked, top N
  ml:           MLResults;
  decision:     DecisionResult;

  /* AI layer — populated in the background after the rest renders */
  aiInsights: AIInsights | null;
  aiLoading:  boolean;
  organization?: OrganizationContext;

  /* Added with blank-aware numbers. Results saved before that do not have these, so read them as optional. */
  pipelineVersion?:  number;             // 2 from the blank-aware pipeline on, 3 once day/month order is settled per column; missing on older saved results
  excludedRows?:     ExcludedRow[];      // rows left out of sales totals (zero or blank sales amount, duplicates), with row number and reason
  returnRows?:       ReturnRow[];        // negative revenue or quantity, summed apart from sales
  undatedRows?:      UndatedRows;        // rows in total sales that have no date, so are not in the monthly series
  qualityAfter?:     DataQualityReport;  // scored on the rows that count toward sales, for the 'after' view. Missing on older saved results
  datasetStatus?:    DatasetStatus;      // ready, usable with caveats, incomplete or not compatible, with every reason. Missing on results saved before it existed
  analysisRowCount?: number;             // rows that count toward sales: engineeredRows.length. source.rowCount stays the rows kept in total
}

export type PipelineOutcome =
  | { ok: true;  result: PipelineResult }
  | { ok: false; error: string };
