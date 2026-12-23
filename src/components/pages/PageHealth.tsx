import type { PipelineResult } from "../../types/pipeline";
import { HealthRing } from "../story/HealthRing";
import { StateMark } from "../workspace/StateMark";
import { healthScoreView } from "../workspace/scoreCardModel";
import { PageHead } from "./PageParts";
import { pageLabel } from "../workspace/navigation";

export function PageHealth({ r }: { r: PipelineResult }) {
  const h = r.decision.health;
  const shown = healthScoreView(r);
  const reading = shown.mark;
  const weakest = h.pillars.reduce((low, p) => (p.score / p.max < low.score / low.max ? p : low));
  return (
    <div className="v2-view">
      <PageHead eyebrow="Business health" title={pageLabel('health')} />
      <section className="v2-rev-hero is-health" aria-label="Overall health score">
        {shown.hasScale && reading ? <HealthRing value={h.total} label={reading.label} tone={reading.tone} /> : <p className="v2-rev-fig">{shown.text}</p>}
        <div>
          {reading && <StateMark tone={reading.tone} label={reading.label} />}
          {shown.hasScale && <p className="v2-lede">{weakest.score < weakest.max ? `${weakest.name} has the most room to improve, at ${weakest.score} out of ${weakest.max}.` : 'Every part of the score is at its maximum.'}</p>}
        </div>
      </section>
      <div className="v2-table-wrap"><table className="v2-table"><caption>Health pillars</caption><thead><tr><th scope="col">Pillar</th><th scope="col" className="num">Score</th><th scope="col">Share of maximum</th></tr></thead><tbody>{h.pillars.map(p => <tr key={p.name}><th scope="row">{p.name}</th><td className="num">{p.score}<span className="v2-unit"> / {p.max}</span></td><td className="read"><span className="v2-bar v2-bar-wide" aria-hidden="true"><i style={{ width: `${(p.score / p.max) * 100}%` }} /></span></td></tr>)}</tbody></table></div>
    </div>
  );
}
