import { useId, useState } from 'react';
import type { MetricKey } from '../types';
import { METRIC_META } from '../lib/metricScale';
import { ModalDialog } from './ModalDialog';

interface MetricToggleProps {
  activeMetric: MetricKey;
  onChange: (metric: MetricKey) => void;
}

const OPTIONS: MetricKey[] = ['votingPowerIndex', 'eventsCount', 'spendingUSD', 'compareStates'];
const DISPLAY_LABELS: Record<MetricKey, string> = {
  votingPowerIndex: 'Electoral Influence',
  eventsCount: 'Campaign Events',
  spendingUSD: 'Campaign Spending',
  compareStates: 'Compare States',
};

const INFO_CONTENT = {
  votingPowerIndex: {
    title: 'About Electoral Influence',
    paragraphs: [
      "In the United States, presidential elections are determined by the Electoral College, in which each state receives a small number of electors who ultimately submit their votes for the president on behalf of their states. States receive electors roughly in proportion to their state's population, but idiosyncrasies in the way these electors are distributed means that states with small populations receive a disproportionately large number of electors. This means that voters in some states having significantly more electoral influence than voters in other states.",
      "Essentially, the Electoral College system creates an environment where everyone's votes are not equal. A single vote cast in a small population state like Wyoming or Vermont counts as much as 3-4 votes in large population states like Texas, Florida, or California.",
    ],
  },
  eventsCount: {
    title: 'About Campaign Events',
    paragraphs: [
      'The vast majority of states require all of their electors to vote for the presidential candidate that won the most votes in their state. This "winner take all" mechanism means that even if a candidate only won a state by a small margin, they still win all of the electoral votes for that state.',
      'Therefore, presidential campaigns are incentivized to concentrate their campaign efforts in states where the vote is likely to be very close (often referred to as "swing states" or "battleground states"), and generally ignore states where the result is likely to be a foregone conclusion. The result is that local issues in battleground states get far more attention at the federal level than issues in non-battleground states, even though there is no particular political significance to these battleground states other than the fact that they happen to have a roughly even split of Republican and Democrat voters.',
    ],
  },
  spendingUSD: {
    title: 'About Campaign Spending',
    paragraphs: [
      'Since the Electoral College system incentivizes campaigns to focus only on battleground states, they generally focus the vast majority of their campaign spending in these states. These battleground states reap the rewards of campaigns spending hundreds of millions of dollars in their states on ad buys and campaign events, simply because the vote in their state happens to be close to 50/50. Campaigns spend little to no money in the rest of the non-swing states.',
    ],
  },
} satisfies Record<Exclude<MetricKey, 'compareStates'>, { title: string; paragraphs: string[] }>;

interface MetricInfoButtonProps {
  title: string;
  paragraphs: string[];
  label: string;
  isActive: boolean;
}

function MetricInfoButton({ title, paragraphs, label, isActive }: MetricInfoButtonProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-label={`${label} info`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full transition-[color,background-color,box-shadow] focus:outline-none focus:ring-2 ${
          isActive
            ? 'text-white/75 hover:bg-white/12 hover:text-amber-200 focus:bg-white/12 focus:text-amber-200 focus:ring-white/20'
            : 'text-slate-500 hover:bg-amber-100 hover:text-amber-700 focus:bg-amber-100 focus:text-amber-700 focus:ring-amber-500/30'
        }`}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4">
          <circle
            cx="8"
            cy="8"
            r="6.25"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <circle cx="8" cy="4.7" r="0.85" fill="currentColor" />
          <path
            d="M8 7.1v4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <ModalDialog
        isOpen={open}
        onClose={() => setOpen(false)}
        title={title}
        titleId={titleId}
        closeLabel={`Close ${label} information`}
      >
        <div className="space-y-4 text-sm leading-6 text-slate-700">
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </ModalDialog>
    </>
  );
}

export function MetricToggle({ activeMetric, onChange }: MetricToggleProps) {
  return (
    <div className="rounded-[22px] border border-white/70 bg-white/88 p-1 shadow-glow backdrop-blur">
      <div className="grid gap-1.5 md:grid-cols-4">
        {OPTIONS.map((metric) => {
          const isActive = metric === activeMetric;
          const meta = METRIC_META[metric];
          const displayLabel = DISPLAY_LABELS[metric];
          const infoContent = metric === 'compareStates' ? null : INFO_CONTENT[metric];

          return (
            <div
              key={metric}
              className={`relative rounded-[16px] border px-3 py-2 text-left transition focus-within:ring-2 focus-within:ring-emerald-500/25 ${
                isActive
                  ? 'border-ink bg-ink text-white shadow-lg'
                  : 'border-slate-200/80 bg-white/70 text-slate-700 hover:border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <button
                type="button"
                aria-pressed={isActive}
                aria-label={`${displayLabel}. ${meta.subtitle}`}
                onClick={() => onChange(metric)}
                className="absolute inset-0 rounded-[16px] focus:outline-none"
              />
              <div className="relative z-10 flex min-h-5 items-center justify-between gap-1.5 pointer-events-none">
                <div className="min-w-0 text-left">
                  <div className="whitespace-nowrap text-[13px] font-semibold leading-none sm:text-sm">
                    {displayLabel}
                  </div>
                </div>
                {infoContent ? (
                  <div className="pointer-events-auto flex h-5 w-5 items-center justify-center">
                    <MetricInfoButton
                      label={displayLabel}
                      title={infoContent.title}
                      paragraphs={infoContent.paragraphs}
                      isActive={isActive}
                    />
                  </div>
                ) : (
                  <div className="h-5 w-5 shrink-0 opacity-0" aria-hidden="true" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
