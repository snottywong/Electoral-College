import type { ComputedStateMetric } from '../types';
import { ModalDialog } from './ModalDialog';

interface DataMethodologyModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: ComputedStateMetric;
}

export function DataMethodologyModal({ isOpen, onClose, state }: DataMethodologyModalProps) {
  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Data Sources"
      titleId="data-sources-title"
      closeLabel="Close data sources dialog"
      maxWidthClassName="max-w-[min(100vw-2rem,52rem)]"
    >
      <div className="space-y-4">
        <section className="rounded-[28px] border border-emerald-950/10 bg-white/90 p-5">
          <div className="grid gap-4 text-sm leading-6 text-slate-700 md:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Population
              </div>
              <div className="mt-1">
                {state.populationYear ?? 'Unknown year'} | {state.populationSourceLabel ?? 'No source label'}
              </div>
              <a
                className="mt-1 inline-flex text-emerald-700 underline decoration-emerald-300 underline-offset-4"
                href="https://www.census.gov/data.html"
                rel="noreferrer"
                target="_blank"
              >
                https://www.census.gov/data.html
              </a>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Electoral votes
              </div>
              <a
                className="mt-1 inline-flex text-emerald-700 underline decoration-emerald-300 underline-offset-4"
                href="https://www.archives.gov/electoral-college/allocation"
                rel="noreferrer"
                target="_blank"
              >
                https://www.archives.gov/electoral-college/allocation
              </a>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Campaign events
              </div>
              <div className="mt-1">FairVote 2024 Presidential campaign event tracker</div>
              <a
                className="mt-1 inline-flex text-emerald-700 underline decoration-emerald-300 underline-offset-4"
                href="https://docs.google.com/spreadsheets/d/17iVQF3ieMhPIRZOf89imN7p3YeEb4c0u7iwX_wI0ZT8/edit?gid=0"
                rel="noreferrer"
                target="_blank"
              >
                FairVote tracker
              </a>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Campaign spending
              </div>
              <div className="mt-1">
                {state.spendingSourceLabel ?? 'Static preprocessed campaign spending totals'}
              </div>
              <a
                className="mt-1 inline-flex text-emerald-700 underline decoration-emerald-300 underline-offset-4"
                href="https://www.fec.gov/data/browse-data/?tab=spending"
                rel="noreferrer"
                target="_blank"
              >
                https://www.fec.gov/data/browse-data/?tab=spending
              </a>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-emerald-950/10 bg-white/90 p-5">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            National Popular Vote
          </div>
          <div className="mt-3 space-y-4 text-sm leading-6 text-slate-700">
            <p>
              There is an effort underway to change the way presidential elections work in the
              United States, nullifying the Electoral College system and replacing it with a simple
              national popular vote.
            </p>
            <p>
              This would equalize everyone&apos;s votes and ensure that every individual has the
              same voting power. It would also incentivize presidential campaigns to focus their
              attention and spending on all states, and address the local issues that are affecting
              all citizens, not just those in swing states. For more information on this ongoing
              effort, visit{' '}
              <a
                className="text-emerald-700 underline decoration-emerald-300 underline-offset-4"
                href="https://www.nationalpopularvote.com/"
                rel="noreferrer"
                target="_blank"
              >
                nationalpopularvote.com
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </ModalDialog>
  );
}
