type OrganicMetrics = {
  pos_1?: number;
  pos_2_3?: number;
  pos_4_10?: number;
  pos_11_20?: number;
  pos_21_30?: number;
  pos_31_40?: number;
  pos_41_50?: number;
  pos_51_60?: number;
  pos_61_70?: number;
  pos_71_80?: number;
  pos_81_90?: number;
  pos_91_100?: number;
};

type Point = {
  year: number;
  month: number;
  metrics: { organic?: OrganicMetrics };
};

type Band = {
  key: string;
  label: string;
  color: string;
  value: (metrics: OrganicMetrics) => number;
};

const bands: Band[] = [
  { key: 'top-1', label: '#1', color: '#059669', value: (m) => m.pos_1 ?? 0 },
  { key: 'top-3', label: '#2–3', color: '#14b8a6', value: (m) => m.pos_2_3 ?? 0 },
  { key: 'top-10', label: '#4–10', color: '#3b82f6', value: (m) => m.pos_4_10 ?? 0 },
  { key: 'top-20', label: '#11–20', color: '#6366f1', value: (m) => m.pos_11_20 ?? 0 },
  { key: 'top-50', label: '#21–50', color: '#f59e0b', value: (m) => (m.pos_21_30 ?? 0) + (m.pos_31_40 ?? 0) + (m.pos_41_50 ?? 0) },
  { key: 'top-100', label: '#51–100', color: '#f97316', value: (m) => (m.pos_51_60 ?? 0) + (m.pos_61_70 ?? 0) + (m.pos_71_80 ?? 0) + (m.pos_81_90 ?? 0) + (m.pos_91_100 ?? 0) },
];

function formatMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function displayShare(count: number, total: number) {
  const percent = total > 0 ? (count / total) * 100 : 0;
  return `${count.toLocaleString('en-GB')} (${percent >= 10 ? Math.round(percent) : percent.toFixed(1)}%)`;
}

function displayVolume(value: number) {
  return new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Round axis steps covering the highest month, e.g. 0, 50 … 300 for a maximum of 258. */
function axisTicks(max: number): number[] {
  const rough = max / 5;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((factor) => factor * magnitude >= rough) ?? 10) * magnitude);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}

export default function RankDistributionChart({ points }: { points: Point[] }) {
  const width = 820;
  const height = 272;
  const left = 42;
  const right = 16;
  const top = 16;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index: number) => points.length === 1 ? left + plotWidth / 2 : left + (index / (points.length - 1)) * plotWidth;
  const values = points.map((point) => bands.map((band) => band.value(point.metrics.organic ?? {})));
  const totals = values.map((counts) => counts.reduce((sum, count) => sum + count, 0));
  const ticks = axisTicks(Math.max(...totals, 1));
  const axisMax = ticks[ticks.length - 1];
  const y = (value: number) => top + plotHeight * (1 - value / axisMax);
  const totalPath = totals.map((total, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(total).toFixed(1)}`).join(' ');
  const tickIndexes = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const areaPath = (bandIndex: number) => {
    const lower = values.map((pointValues) => pointValues.slice(0, bandIndex).reduce((sum, value) => sum + value, 0));
    const upper = values.map((pointValues, index) => lower[index] + pointValues[bandIndex]);
    const topEdge = upper.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
    const bottomEdge = lower.slice().reverse().map((value, reverseIndex) => `L${x(points.length - 1 - reverseIndex).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
    return `${topEdge} ${bottomEdge} Z`;
  };

  return (
    <section className="bg-white border border-slate-200 rounded-3xl p-6 dark:bg-slate-900 dark:border-slate-800">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.18em] dark:text-blue-400">SERP mix</p>
          <h2 className="mt-1 text-base font-black tracking-tight text-slate-900 dark:text-white">Position distribution over time</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The height is the number of ranked keywords each month; the colours show how they split by position.</p>
        </div>
        <div className="flex max-w-md flex-wrap justify-end gap-x-3 gap-y-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-300"><i className="h-0.5 w-3 bg-blue-700 dark:bg-blue-300" />Ranked keywords</span>
          {bands.map((band) => <span key={band.key} className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ backgroundColor: band.color }} />{band.label}</span>)}
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl bg-slate-50 p-2 dark:bg-slate-950/60">
        <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[620px] h-auto w-full" role="img" aria-label="Monthly position distribution and total ranked keywords">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} stroke="currentColor" strokeOpacity="0.10" />
              <text x={left - 8} y={y(tick) + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.5">{displayVolume(tick)}</text>
            </g>
          ))}
          {points.length === 1
            ? bands.map((band, bandIndex) => {
              const lower = values[0].slice(0, bandIndex).reduce((sum, value) => sum + value, 0);
              const upper = lower + values[0][bandIndex];
              return <rect key={band.key} x={x(0) - 34} y={y(upper)} width="68" height={y(lower) - y(upper)} fill={band.color}><title>{`${band.label}: ${displayShare(values[0][bandIndex], totals[0])}`}</title></rect>;
            })
            : bands.map((band, index) => <path key={band.key} d={areaPath(index)} fill={band.color} fillOpacity="0.88" stroke="white" strokeOpacity="0.45" strokeWidth="1"><title>{band.label}</title></path>)}
          {totals.length > 1 && <path d={totalPath} fill="none" stroke="#1d4ed8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
          {points.map((point, index) => {
            const step = points.length > 1 ? plotWidth / (points.length - 1) : 68;
            const leftEdge = Math.max(left, x(index) - step / 2);
            const rightEdge = Math.min(width - right, x(index) + step / 2);
            const tooltip = `${totals[index].toLocaleString('en-GB')} ranked keywords; ${bands.map((band, bandIndex) => `${band.label}: ${displayShare(values[index][bandIndex], totals[index])}`).join('; ')}`;
            return (
              <g key={`${point.year}-${point.month}`}>
                <line x1={x(index)} x2={x(index)} y1={top} y2={height - bottom} stroke="currentColor" strokeOpacity="0.08" />
                <circle cx={x(index)} cy={y(totals[index])} r="3.5" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="2" />
                <rect x={leftEdge} y={top} width={rightEdge - leftEdge} height={plotHeight} fill="transparent"><title>{`${formatMonth(point.year, point.month)} — ${tooltip}`}</title></rect>
              </g>
            );
          })}
          {tickIndexes.map((index) => <text key={index} x={x(index)} y={height - 11} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'} fontSize="9" fill="currentColor" opacity="0.58">{formatMonth(points[index].year, points[index].month)}</text>)}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[10px] text-slate-400 dark:text-slate-500"><span>Scale: ranked keywords in Google’s top 100.</span><span>Hover a month for the count and share of each position range.</span></div>
    </section>
  );
}
