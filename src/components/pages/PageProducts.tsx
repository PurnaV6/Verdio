import { computeCategoryBreakdown } from "../../lib/analysis/categoryBreakdown";
import { bestColumnOfRole, primaryMeasureColumn } from "../../lib/analysis/pickColumns";
import type { PipelineResult } from "../../types/pipeline";
import { fmtN } from "../workspace/format";
import { labelForMeasure } from "../../lib/labels";
import { PageEmpty, PageHead } from "./PageParts";
import { pageLabel } from "../workspace/navigation";

export function PageProducts({ r }: { r: PipelineResult }) {
  const measureCol = primaryMeasureColumn(r.semantics.columns, r.engineeredRows); 
  // A file with no product column can still name a category: the one the concentration check already uses.
  const concentration = r.capabilities.capabilities.find(item => item.type === 'concentration_analysis' && item.available && item.columns.length >= 2);
  const productCol = bestColumnOfRole(r.semantics.columns, 'product') ?? concentration?.columns[0];
  if (!measureCol || !productCol) return <PageEmpty title={pageLabel('products')} message="This page needs a product or category column and a sales amount. Your file does not have both." />;
  const quantity = r.semantics.columns.find(c => c.columnName === measureCol)?.businessRole === 'quantity';
  const rows = computeCategoryBreakdown(r.engineeredRows, productCol, measureCol).slice(0,12);
  return <div className="v2-view"><PageHead eyebrow="Product breakdown" title={pageLabel('products')}>Which parts of the range bring in the most, largest first.</PageHead><div className="v2-table-wrap"><table className="v2-table"><caption>{labelForMeasure(measureCol)} by {productCol}</caption><thead><tr><th scope="col">#</th><th scope="col">{productCol}</th><th scope="col" className="num">{labelForMeasure(measureCol)}</th><th scope="col" className="num">Orders</th><th scope="col">Share</th></tr></thead><tbody>{rows.map((row,i)=><tr key={row.label}><td className="v2-tag">{i+1}</td><th scope="row">{row.label}</th><td className="num">{quantity ? fmtN(row.value) : `£${Math.round(row.value).toLocaleString('en-GB')}`}</td><td className="num">{fmtN(row.count)}</td><td className="read"><span className="v2-bar" aria-hidden="true"><i style={{width:`${row.pct}%`}} /></span><span className="v2-tag">{row.pct}%</span></td></tr>)}</tbody></table></div></div>;
}
