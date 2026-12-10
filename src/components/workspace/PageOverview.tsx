import { useMemo, useState, type KeyboardEvent } from "react";
import type { PipelineResult } from "../../types/pipeline";
import type { EnrichedRecommendation } from "../../lib/decision/verdioDecisionEngine";
import { computeCategoryBreakdown } from "../../lib/analysis/categoryBreakdown";
import { bestColumnOfRole, primaryMeasureColumn } from "../../lib/analysis/pickColumns";
import { labelForMeasure } from "../../lib/labels";
import { buildMondayBrief, buildStory, CONFIDENCE_THRESHOLDS, formatters } from "../../lib/story";
import { compareUploads, takeSnapshot, type UploadSnapshot } from "../../lib/compare/uploadComparison";
import { selectionParts, shareSlice, trendSlice } from "../../lib/analysis/slicing";
import { CannotShow, KpiTile, RingChart, ShareBars, StackedSegmentBar, TrendChart, canRing, usableForecast } from "../charts/kit";
import { StoryStrip } from "../story/StoryStrip";
import { ExecutiveRevenue } from "./ExecutiveRevenue";
import { OverviewSlicers } from "./OverviewSlicers";
import { useOverviewSlices, type OverviewSlices } from "./overviewSlices";
import { SkeletonBlock } from "./Skeleton";
import { StateMark } from "./StateMark";
import { WhatChanged } from "./WhatChanged";
import { guardMoneyText } from "./moneyTextModel";
import { fmtN } from "./format";
import { forecastAhead, headline, moveReading, riskCounts, riskReading, segmentCounts, shareItems } from "./overviewModel";
import { getRevenueView, NO_EARLIER_PERIOD } from "./revenue";
import { healthScoreView, qualityScoreView, type ScoreView } from "./scoreCardModel";
import { moneyFiguresView, type MoneyFiguresView } from "./statusBannerModel";

type RevenueView = ReturnType<typeof getRevenueView>;
type Section = 'overview' | 'revenue';
const SECTIONS: Section[] = ['overview', 'revenue'];

const { formatCount, formatPounds } = formatters;

export function PageOverview({ r, previous = null }: { r: PipelineResult; previous?: UploadSnapshot | null }) {
  const topRisk = r.decision.risks[0]; const topRec = r.decision.recommendations[0];
  const [section,setSection]=useState<Section>('overview');
  const health=healthScoreView(r);
  const revenue=useMemo(()=>getRevenueView(r),[r]);
  const slices=useOverviewSlices(r,revenue.series);
  const story=useMemo(()=>buildStory('overview',r),[r]);
  // A file whose sales cannot be relied on shows no money figures, only the reason.
  const figures=useMemo(()=>moneyFiguresView(r.datasetStatus),[r.datasetStatus]);
  const brief=useMemo(()=>buildMondayBrief(r),[r]);
  const comparison=useMemo(()=>compareUploads(previous,takeSnapshot(r)),[previous,r]);
  const recConfidence=(topRec as Partial<EnrichedRecommendation>|undefined)?.confidence;
  const fileName=r.source.fileName;

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const i=SECTIONS.indexOf(section);
    const next=e.key==='ArrowRight'?SECTIONS[(i+1)%SECTIONS.length]:e.key==='ArrowLeft'?SECTIONS[(i+SECTIONS.length-1)%SECTIONS.length]:e.key==='Home'?SECTIONS[0]:e.key==='End'?SECTIONS[SECTIONS.length-1]:null;
    if(!next)return;
    e.preventDefault(); setSection(next);
    document.getElementById(`v2-tab-${next}`)?.focus();
  }

  return (
    <div className="v2-view">
      <header className="v2-view-head">
        <h1 className="v2-lead">{headline({changePct:figures.withheld?null:revenue.changePct,latestLabel:revenue.series?.points.at(-1)?.label,action:topRec?.title,rows:r.source.rowCount}).split(/ (?=First: )/).map((sentence,i)=><span key={i}>{i>0&&' '}{sentence}</span>)}</h1>
        {topRec&&<p>{guardMoneyText(r.datasetStatus, topRec.desc)}</p>}
      </header>
      <div className="v2-tabs" role="tablist" aria-label="Executive workspace views">
        <button type="button" role="tab" id="v2-tab-overview" aria-selected={section==='overview'} aria-controls="v2-panel-overview" tabIndex={section==='overview'?0:-1} onKeyDown={onTabKeyDown} onClick={()=>setSection('overview')}>Overview</button>
        <button type="button" role="tab" id="v2-tab-revenue" aria-selected={section==='revenue'} aria-controls="v2-panel-revenue" tabIndex={section==='revenue'?0:-1} onKeyDown={onTabKeyDown} onClick={()=>setSection('revenue')}>Revenue</button>
      </div>

      {section==='revenue'
        ?<div role="tabpanel" id="v2-panel-revenue" aria-labelledby="v2-tab-revenue">{figures.withheld?<WithheldPanel title="Revenue" figures={figures}/>:<ExecutiveRevenue result={r}/>}</div>
        :<div role="tabpanel" id="v2-panel-overview" aria-labelledby="v2-tab-overview" className="v2-ov-body">
          {comparison&&<WhatChanged comparison={comparison}/>}
          <KeyFigures r={r} view={revenue} health={health} figures={figures}/>
          <NextActions r={r} withheld={figures.withheld}/>
          {!figures.withheld&&<OverviewSlicers slices={slices}/>}
          <div className="v2-ov-row is-wide">
            {figures.withheld?<WithheldPanel title="Sales trend and forecast" figures={figures}/>:<TrendPanel r={r} view={revenue} slices={slices}/>}
            <RisksPanel r={r}/>
          </div>
          <div className="v2-ov-row">
            {figures.withheld?<WithheldPanel title="Where sales come from" figures={figures}/>:<SharesPanel r={r} slices={slices}/>}
            <SegmentsPanel r={r}/>
          </div>
          <StoryStrip outcome={story} title="How we know this" brief={brief}/>
          <div className="v2-ov-row">
            <section className="v2-ov-panel" aria-labelledby="v2-ov-summary-title">
              <h2 id="v2-ov-summary-title" className="v2-ov-h">Summary</h2>
              <div className="v2-ov-ai" aria-busy={r.aiLoading}>
                <p className="v2-ov-label">{r.aiInsights?.source==='built-in'&&!r.aiLoading?'Built-in summary':`AI summary · ${r.aiLoading?'generating':'ready'}`}</p>
                {r.aiLoading?<SkeletonBlock lines={2}/>:<p>{r.aiInsights?.executiveSummary ? guardMoneyText(r.datasetStatus, r.aiInsights.executiveSummary) : 'AI analysis will appear here when the executive summary is available.'}</p>}{!r.aiLoading&&r.aiInsights?.notice&&<p className="v2-ai-notice">{r.aiInsights.notice}</p>}
              </div>
            </section>
            <section className="v2-ov-panel" aria-labelledby="v2-ov-evidence-title">
              <h2 id="v2-ov-evidence-title" className="v2-ov-h">Evidence</h2>
              <ul className="v2-ov-evidence">
                <li>{fmtN(r.source.rowCount)} records reviewed<span className="v2-tag"><b>{fileName}</b> · {r.profile.columnCount} classified fields</span></li>
                {topRisk&&<li>Top risk rated {topRisk.level}{topRisk.sourceColumns.length>0&&<span className="v2-tag"><b>{topRisk.sourceColumns.join(', ')}</b> · risk detection</span>}</li>}
                {topRec&&<li>Top recommendation: {topRec.title}{(topRec.sourceColumns.length>0||typeof recConfidence==='number')&&<span className="v2-tag">{topRec.sourceColumns.length>0&&<b>{topRec.sourceColumns.join(', ')}</b>}{topRec.sourceColumns.length>0&&typeof recConfidence==='number'&&' · '}{typeof recConfidence==='number'&&`${Math.round(recConfidence*100)}% data reliability`}</span>}</li>}
                {r.organization&&<li>{r.organization.datasets.length} connected datasets<span className="v2-tag"><b>{r.organization.datasets.map(dataset=>dataset.fileName).join(', ')}</b></span></li>}
              </ul>
            </section>
          </div>
          <p className="v2-ov-legend"><strong>Reading the states:</strong> each state has a word and a shape as well as a colour. ✓ ok, ● watch, ▲ risk.</p>
        </div>}
    </div>
  );
}

/* ── What to do next: every recommended action, most important first ── */

function NextActions({ r, withheld }: { r: PipelineResult; withheld: boolean }) {
  const actions = r.decision.recommendations as Partial<EnrichedRecommendation>[] & PipelineResult['decision']['recommendations'];
  if (!actions.length) return null;
  return (
    <section className="v2-next" aria-labelledby="v2-next-title">
      <h2 id="v2-next-title" className="v2-ov-h">What to do next</h2>
      <table>
        <thead><tr><th scope="col">Action</th><th scope="col" className="v2-next-effort">Effort</th><th scope="col" className="v2-next-figure">Planning estimate</th></tr></thead>
        <tbody>{actions.map((action, i) => {
          const impact = withheld ? undefined : action.financialImpact;
          return (
            <tr key={`${i}-${action.title}`}>
              <td><strong>{action.title}</strong>{action.sourceColumns && action.sourceColumns.length > 0 && <span className="v2-tag">From {action.sourceColumns.join(', ')}</span>}</td>
              <td className="v2-next-effort">{action.effortDays ? `${action.effortDays} ${action.effortDays === 1 ? 'day' : 'days'}` : ''}</td>
              <td className="v2-next-figure">{impact ? <><strong>{formatPounds(impact.estimatedValue)}</strong><span className="v2-tag">{formatPounds(impact.rangeLow)} to {formatPounds(impact.rangeHigh)}</span></> : <span className="v2-tag">Not estimated</span>}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}

/* ── Key figures: six tiles, every value read from the pipeline ── */

function KeyFigures({ r, view, health, figures }: { r: PipelineResult; view: RevenueView; health: ScoreView; figures: MoneyFiguresView }) {
  const series = view.series;
  const points = series?.points ?? [];
  const latest = points.at(-1);
  const move = moveReading(view.changePct, points.at(-2)?.label);
  const measureLabel = series ? labelForMeasure(series.measureColumn) : 'Revenue';

  const forecast = view.revenueForecast;
  const first = forecast?.points[0];
  const forecastUsable = !!forecast && !!first && forecast.holtNextPeriod > 0
    && usableForecast(forecast.points.map(p => ({ label: p.periodLabel, value: p.value }))).length > 0;
  const minMonths = CONFIDENCE_THRESHOLDS.minMonthsForForecast;

  const seg = r.ml.segmentation && r.ml.segmentation.segments.length ? r.ml.segmentation : null;
  const counts = seg ? segmentCounts(seg.segments) : [];
  const lapsed = counts.filter(item => item.key === 'atRisk' || item.key === 'lost');
  const quality = qualityScoreView(r);
  const salesKnown = !!view.revenueColumn || view.connectedRevenue !== undefined;

  return (
    <section aria-labelledby="v2-ov-figures-title">
      <h2 id="v2-ov-figures-title" className="sr-only">Key figures</h2>
      <ul className="v2-ov-tiles">
        <li className="v2-ov-tile">
          <KpiTile label="Business health" value={<>{health.text}{health.hasScale&&<span className="v2-ov-unit"> /100</span>}</>}
            sub={<>{health.mark&&<StateMark tone={health.mark.tone} label={health.mark.label}/>}<span className="v2-tag v2-ov-src">combined operational, quality and risk assessment</span></>}/>
        </li>
        {figures.withheld
          ?<li className="v2-ov-tile v2-ds-nofig">
            <p className="v2-kc-kpi-label">Sales figures</p>
            <p className="v2-ds-nofig-line">{figures.message}.</p>
            {figures.reason&&<p className="v2-ds-nofig-reason">{figures.reason}</p>}
          </li>
          :<>
        <li className="v2-ov-tile">
          <KpiTile label="Total sales in your file" value={salesKnown && view.total ? formatPounds(view.total) : 'Not available'}
            sub={<span className="v2-tag v2-ov-src">{view.connectedRevenue!==undefined?<><b>connected sales source</b> · reconciled across the connected source</>:view.revenueColumn?<><b>{view.revenueColumn}</b> · mapped sales field</>:'Sales field not detected'}</span>}/>
        </li>
        <li className="v2-ov-tile">
          <KpiTile label={latest ? `Sales in ${latest.label}` : 'Latest month sales'} value={latest ? formatPounds(latest.value) : 'Not available'}
            spark={points.slice(-12).map(p => ({ label: p.label, value: p.value }))} sparkName={`Monthly ${measureLabel.toLowerCase()}, latest 12 months`}
            sub={latest
              ? (move ? <><StateMark tone={move.tone} label={move.word}/> <span className="v2-ov-vs">{move.vs}</span></> : <span className="v2-ov-vs">{NO_EARLIER_PERIOD}</span>)
              : <span className="v2-ov-vs">No date column paired with a sales amount</span>}/>
        </li>
        <li className="v2-ov-tile">
          <KpiTile label={forecastUsable && first ? `Next month, ${first.periodLabel}` : 'Next month'} value={forecastUsable && forecast ? formatPounds(forecast.holtNextPeriod) : 'Not available'}
            sub={forecastUsable && first && forecast
              ? <><StateMark tone="watch" label={`Estimate, ${forecast.scenario} case`}/><span className="v2-tag v2-ov-src">Planning range {formatPounds(first.low)} to {formatPounds(first.high)}</span></>
              : <span className="v2-ov-vs">A forecast needs at least {minMonths} months of dated sales. {points.length > 0 ? `Your file has ${points.length}.` : 'Your file has no dated sales series.'}</span>}/>
        </li>
          </>}
        <li className="v2-ov-tile">
          <KpiTile label="Customers" value={seg ? formatCount(seg.segments.length) : 'Not available'}
            sub={seg
              ? (lapsed.length > 0
                ? <><StateMark tone="watch" label="Watch"/> <span className="v2-ov-vs">{lapsed.map(item => `${formatCount(item.value)} ${item.label.toLowerCase()}`).join(', ')}</span></>
                : <StateMark tone="ok" label="None at risk"/>)
              : <span className="v2-ov-vs">Customer analysis needs a customer, date and amount column.</span>}/>
        </li>
        <li className="v2-ov-tile">
          <KpiTile label="Data quality" value={<>{quality.text}{quality.hasScale&&<span className="v2-ov-unit"> /100</span>}</>}
            sub={<>{quality.mark&&<StateMark tone={quality.mark.tone} label={quality.mark.label}/>}<span className="v2-tag v2-ov-src"><b>quality check</b> · completeness, validity, consistency</span></>}/>
        </li>
      </ul>
    </section>
  );
}

/* ── Shown in place of a money chart when the file's sales figures cannot be relied on ── */

function WithheldPanel({ title, figures }: { title: string; figures: MoneyFiguresView }) {
  return (
    <section className="v2-ov-panel">
      <h2 className="v2-ov-h">{title}</h2>
      <CannotShow message={`${figures.message}.${figures.reason ? ` ${figures.reason}` : ''}`}/>
    </section>
  );
}

/* ── Sales trend and forecast ── */

function TrendPanel({ r, view, slices }: { r: PipelineResult; view: RevenueView; slices: OverviewSlices }) {
  const series = view.series;
  const measureLabel = series ? labelForMeasure(series.measureColumn) : 'Revenue';
  const { cube, state } = slices;
  // With a slicer in play the actuals come from the file's own rows for that cut; the forecast is never recomputed.
  const cut = useMemo(() => (cube ? trendSlice(cube, state) : null), [cube, state]);
  const parts = useMemo(() => (cube ? selectionParts(cube, state) : []), [cube, state]);
  const actual = useMemo(
    () => (cut ? cut.points.map(p => ({ label: p.label, value: p.value })) : series?.points.map(p => ({ label: p.label, value: p.value })) ?? []),
    [cut, series],
  );
  const forecastApplies = !cut || (state.value === null && cut.coversLatest);
  const allAhead = useMemo(() => forecastAhead(series?.measureColumn, r.ml.forecast), [series, r.ml.forecast]);
  const ahead = forecastApplies ? allAhead : [];
  const aheadUsable = usableForecast(ahead.map(p => ({ label: p.label, value: p.value }))).length > 0;
  const first = actual[0];
  const last = actual.at(-1);
  const what = parts.length > 0 ? ` (${parts.join(', ')})` : '';
  const subtitle = first && last
    ? `Monthly ${measureLabel.toLowerCase()}${what}, ${first.label} to ${last.label}${aheadUsable ? `, with the next ${formatCount(ahead.length)} months and their planning range` : ''}`
    : undefined;

  return (
    <section className="v2-ov-panel" aria-labelledby="v2-ov-trend-title">
      <h2 id="v2-ov-trend-title" className="v2-ov-h">Sales trend and forecast</h2>
      {series && cut?.empty
        ? <CannotShow message={`No ${measureLabel.toLowerCase()} rows for ${parts.join(', ')}. Choose another value or reset the slicers.`}/>
        : series
        ? <>
          <TrendChart name={`Monthly ${measureLabel.toLowerCase()}${what}`} actual={actual} forecast={ahead} format="currency" valueLabel={measureLabel} subtitle={subtitle} marked={cut?.markedLabel ?? undefined}/>
          {!forecastApplies && <p className="v2-ov-note">The forecast is for all {measureLabel.toLowerCase()} from the latest month on, so it is not drawn for this selection. Reset the slicers to see it.</p>}
          {forecastApplies && !aheadUsable && <p className="v2-ov-note">No forecast is shown: it needs at least {CONFIDENCE_THRESHOLDS.minMonthsForForecast} months of dated sales, and your file has {series.points.length}.</p>}
        </>
        : <CannotShow message="Cannot show this chart: the file has no date paired with a sales amount. Map a date column and a sales amount in Data Hub."/>}
    </section>
  );
}

/* ── Risks ── */

function RisksPanel({ r }: { r: PipelineResult }) {
  const risks = r.decision.risks;
  const counts = riskCounts(risks);
  const unavailable = r.capabilities.capabilities.find(item => !item.available)?.reason;
  return (
    <section className="v2-ov-panel" aria-labelledby="v2-ov-risks-title">
      <h2 id="v2-ov-risks-title" className="v2-ov-h">Risks</h2>
      <p className="v2-ov-sub">{counts.total > 0
        ? `${formatCount(counts.total)} found: ${formatCount(counts.high)} high, ${formatCount(counts.medium)} medium, ${formatCount(counts.low)} low. Most serious first.`
        : unavailable ? `The risk checks could not run on this file: ${unavailable.replace(/\.$/, '')}.` : 'No risks were found in this file.'}</p>
      {counts.total > 0 && (
        <ul className="v2-ov-risks">
          {risks.map((risk, i) => {
            const reading = riskReading(risk.level);
            return (
              <li key={`${i}-${risk.title}`}>
                <StateMark tone={reading.tone} label={reading.label}/>
                <h3>{risk.title}</h3>
                <p>{risk.desc}</p>
                {risk.sourceColumns.length > 0 && <p className="v2-tag"><b>{risk.sourceColumns.join(', ')}</b> · risk detection</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ── Where sales come from ── */

function SharesPanel({ r, slices }: { r: PipelineResult; slices: OverviewSlices }) {
  // The category and amount the concentration risk was computed on; else the product column the Products page uses.
  const concentration = r.capabilities.capabilities.find(item => item.type === 'concentration_analysis' && item.available && item.columns.length >= 2);
  const measureCol = concentration ? concentration.columns[1] : primaryMeasureColumn(r.semantics.columns, r.engineeredRows);
  const productCol = concentration ? concentration.columns[0] : bestColumnOfRole(r.semantics.columns, 'product');
  const rows = useMemo(
    () => (measureCol && productCol ? computeCategoryBreakdown(r.engineeredRows, productCol, measureCol) : []),
    [r.engineeredRows, measureCol, productCol],
  );
  const { cube, state } = slices;
  // With the slicers on, the split comes from the cube (the same rows and measure as the trend) for the chosen column,
  // period and month. Untouched slicers give exactly the whole-file figures computed above.
  const cubeShare = useMemo(() => (cube ? shareSlice(cube, state) : null), [cube, state]);
  const shownMeasure = cube && cubeShare ? cube.measureColumn : measureCol;
  const shownColumn = cube && cubeShare ? state.dimension : productCol;
  const measureLabel = shownMeasure ? labelForMeasure(shownMeasure) : '';
  const quantity = !!shownMeasure && r.semantics.columns.find(c => c.columnName === shownMeasure)?.businessRole === 'quantity';
  const parts = useMemo(() => (cube && cubeShare ? selectionParts(cube, { ...state, value: null }) : []), [cube, cubeShare, state]);
  // The ring is given every value, negatives included, so it can refuse a split that is not a share of a whole.
  const ringItems = useMemo(
    () => (cubeShare ? cubeShare.items : rows).map(i => ({ label: i.label, value: i.value })),
    [cubeShare, rows],
  );
  const valueCount = ringItems.filter(i => i.value > 0).length;
  const where = parts.length > 0 ? `, ${parts.join(', ')}` : cubeShare ? ', whole file' : '';
  const format = quantity ? 'count' : 'currency';
  const subtitle = `${measureLabel} by ${shownColumn}${where}, ${formatCount(valueCount)} ${valueCount === 1 ? 'value' : 'values'}`;
  const linked = cube && cubeShare ? { selectedLabel: state.value, onSelect: (label: string | null) => slices.set({ value: label }) } : {};

  return (
    <section className="v2-ov-panel" aria-labelledby="v2-ov-shares-title">
      <h2 id="v2-ov-shares-title" className="v2-ov-h">Where sales come from</h2>
      {shownMeasure && shownColumn && ringItems.length > 0
        ? (canRing(ringItems)
          ? <RingChart name={`Share of ${measureLabel.toLowerCase()} by ${shownColumn}${parts.length > 0 ? ` (${parts.join(', ')})` : ''}`} items={ringItems} format={format}
              centreLabel={parts.at(-1) ?? 'all months'} categoryLabel={shownColumn} valueLabel={measureLabel} subtitle={subtitle} {...linked}/>
          : <ShareBars name={`Share of ${measureLabel.toLowerCase()} by ${shownColumn}`} items={shareItems(ringItems)} format={format}
              categoryLabel={shownColumn} valueLabel={measureLabel} subtitle={subtitle}/>)
        : <CannotShow message="Cannot show this chart: no product column and sales amount column were found. Map them in Data Hub."/>}
    </section>
  );
}

/* ── Customer segments ── */

function SegmentsPanel({ r }: { r: PipelineResult }) {
  const seg = r.ml.segmentation;
  const counts = useMemo(() => (seg ? segmentCounts(seg.segments) : []), [seg]);
  return (
    <section className="v2-ov-panel" aria-labelledby="v2-ov-segments-title">
      <h2 id="v2-ov-segments-title" className="v2-ov-h">Customer segments</h2>
      {seg && counts.length > 0
        ? (canRing(counts)
          ? <RingChart name="Customer segments" items={counts.map(item => ({ label: item.label, value: item.value }))} format="count" centreLabel="customers"
              categoryLabel="Segment" valueLabel="Customers" subtitle={`${formatCount(seg.segments.length)} customers in ${seg.customerColumn}, by spend, orders and recent activity`}/>
          : <StackedSegmentBar name="Customer segments" segments={counts.map(item => ({ label: item.label, value: item.value }))}
              categoryLabel="Segment" valueLabel="Customers" subtitle={`${formatCount(seg.segments.length)} customers in ${seg.customerColumn}, by spend, orders and recent activity`}/>)
        : <CannotShow message="Cannot show this chart: customer analysis needs a customer, date and amount column. Map them in Data Hub."/>}
    </section>
  );
}
