import { BrandMark } from '../BrandMark';
import { UploadCloud, X } from "lucide-react";
import type { PipelineResult } from "../../types/pipeline";
import { SECTIONS, pageLabel, sectionOf } from "./navigation";
import { fmtN } from "./format";

export function Sidebar({ page, setPage, result, onReset, open, shut, onClose }: { page: string; setPage: (p: string) => void; result: PipelineResult; onReset: () => void; open: boolean; shut: boolean; onClose: () => void }) {
  const current = sectionOf(page).id;
  return (
    <><button aria-label="Close navigation" onClick={onClose} className={`mobile-scrim ${open ? 'is-open' : ''}`} /><aside aria-label="Workspace" className={`app-sidebar v2-rail fixed left-0 top-0 h-screen w-[232px] flex flex-col z-50 ${open ? 'is-open' : ''} ${shut ? 'is-shut' : ''}`}>
      <div className="v2-rail-top">
        <span className="v2-rail-mark"><BrandMark /><b>Verd.</b><i>io</i></span>
        <button aria-label="Close navigation" onClick={onClose} className="v2-rail-close lg:hidden"><X size={19}/></button>
      </div>
      <nav aria-label="Workspace pages" className="v2-rail-nav">
        {SECTIONS.map(section => (
          <button key={section.id} type="button" aria-current={current === section.id ? 'page' : undefined} onClick={() => { setPage(section.pages[0]); onClose(); }} className={`v2-rail-link ${current === section.id ? 'is-active' : ''} ${section.id === 'data' ? 'is-apart' : ''}`}>
            <span className="v2-rail-label">{section.label}</span>
          </button>
        ))}
      </nav>
      <div className="v2-rail-foot">
        <p className="v2-rail-file"><b>{result.source.fileName}</b>{fmtN(result.source.rowCount)} rows</p>
        <button type="button" onClick={onReset} className="v2-rail-upload"><UploadCloud size={14} aria-hidden="true"/> Change file</button>
      </div>
    </aside></>
  );
}

/** The pages inside the current section. */
export function SectionTabs({ page, setPage }: { page: string; setPage: (p: string) => void }) {
  const section = sectionOf(page);
  if (section.pages.length < 2) return null;
  return (
    <nav aria-label={`${section.label} pages`} className="v2-section-tabs">
      {section.pages.map(id => <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>{id === 'overview' ? 'Summary' : pageLabel(id)}</button>)}
    </nav>
  );
}
