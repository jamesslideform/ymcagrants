import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from "recharts";
import type { PieSectorDataItem, TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

/** One slice of a summary pie, and its line in the list below the chart. */
export interface SummarySlice {
  name: string;
  /** Drives the slice's size. */
  value: number;
  /** How the value reads in the list and the tooltip, e.g. "$1,500.00". */
  display: string;
  color: string;
}

interface PieSlice extends SummarySlice {
  /** Share of the whole pie, 0–100. */
  percent: number;
}

/** People who've asked their OS for less motion get the chart without it. */
function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** The hovered slice pushes out past the circle. */
function HoveredSlice(props: PieSectorDataItem) {
  return <Sector {...props} outerRadius={(props.outerRadius ?? 0) + 8} />;
}

/**
 * The overview's pie panels: a centred title, a pie that sweeps in from
 * 12 o'clock, and a list below with the total and one line per slice. Hovering
 * a slice pushes it out and highlights its line.
 */
export function SummaryPie({
  title,
  slices,
  total,
  emptyMessage,
  description,
  className,
}: {
  title: string;
  slices: readonly SummarySlice[];
  /** The first line of the list, above the per-slice lines. */
  total: { label: string; display: string };
  /** Shown instead of the pie when every slice is zero. */
  emptyMessage: string;
  /** What the chart says, for screen readers. */
  description: string;
  /** Extra class on the panel, e.g. a size variant. */
  className?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const animate: boolean = !prefersReducedMotion();

  const pieTotal: number = slices.reduce((sum, slice) => sum + slice.value, 0);
  const pieSlices: PieSlice[] = slices.map((slice) => ({
    ...slice,
    percent: pieTotal === 0 ? 0 : (slice.value / pieTotal) * 100,
  }));

  return (
    <section className={className ? `panel summary-pie ${className}` : "panel summary-pie"}>
      <h2 className="panel__title">{title}</h2>

      {pieTotal === 0 ? (
        <p className="muted">{emptyMessage}</p>
      ) : (
        <div className="summary-pie__chart" role="img" aria-label={description}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieSlices}
                dataKey="value"
                nameKey="name"
                startAngle={90}
                endAngle={-270}
                outerRadius="88%"
                stroke="var(--surface)"
                strokeWidth={2}
                isAnimationActive={animate}
                animationBegin={0}
                animationDuration={800}
                animationEasing="ease-out"
                activeShape={HoveredSlice}
                onMouseEnter={(_, index) => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
              >
                {pieSlices.map((slice) => (
                  <Cell key={slice.name} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip content={SliceTooltip} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      <dl className="summary-pie__totals">
        <div className="summary-pie__row">
          <dt>{total.label}</dt>
          <dd>{total.display}</dd>
        </div>
        {pieSlices.map((slice, index) => (
          <div
            key={slice.name}
            className={
              hovered === index
                ? "summary-pie__row summary-pie__row--active"
                : "summary-pie__row"
            }
          >
            <dt>
              <span className="summary-pie__swatch" style={{ background: slice.color }} />
              {slice.name}
            </dt>
            <dd>{slice.display}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SliceTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) {
    return null;
  }
  const slice = payload[0].payload as PieSlice;
  return (
    <div className="chart-tooltip">
      <span className="summary-pie__swatch" style={{ background: slice.color }} />
      <strong>{slice.name}</strong> {slice.display}
      <span className="muted muted--inline">{slice.percent.toFixed(1)}%</span>
    </div>
  );
}
