import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from "recharts";
import type { PieSectorDataItem, TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import { formatMoney } from "../format";
import type { DecimalString } from "../types";

interface Slice {
  name: string;
  /** Dollars, for the chart's geometry. */
  value: number;
  /** The exact amount, for display. */
  amount: DecimalString;
  /** Share of the total requested, 0–100. */
  percent: number;
  color: string;
}

/** Money as whole cents, so the subtraction can't drift. */
function toCents(value: DecimalString): number {
  const parsed: number = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function centsToDecimal(cents: number): DecimalString {
  return (cents / 100).toFixed(2);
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
 * How much of the money asked for has come in.
 *
 * The whole pie is the total requested. The funded slice is what's been
 * received; the unfunded slice is the rest. A grant can award more than was
 * asked for, so unfunded never goes below zero.
 */
export function FundingSummary({
  totalRequested,
  totalReceived,
}: {
  totalRequested: DecimalString;
  totalReceived: DecimalString;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const animate: boolean = !prefersReducedMotion();

  const requestedCents: number = toCents(totalRequested);
  const receivedCents: number = toCents(totalReceived);
  const outstandingCents: number = Math.max(0, requestedCents - receivedCents);
  const outstanding: DecimalString = centsToDecimal(outstandingCents);

  const pieTotal: number = receivedCents + outstandingCents;
  const share = (cents: number): number => (pieTotal === 0 ? 0 : (cents / pieTotal) * 100);

  const slices: Slice[] = [
    {
      name: "Received",
      value: receivedCents / 100,
      amount: totalReceived,
      percent: share(receivedCents),
      color: "var(--brand)",
    },
    {
      name: "Outstanding",
      value: outstandingCents / 100,
      amount: outstanding,
      percent: share(outstandingCents),
      color: "var(--muted)",
    },
  ];

  return (
    <section className="panel funding-summary">
      <h2 className="panel__title">Funding Summary</h2>

      {requestedCents === 0 ? (
        <p className="muted">No funding recorded yet.</p>
      ) : (
        <div
          className="funding-summary__chart"
          role="img"
          aria-label={`${formatMoney(totalReceived)} received of ${formatMoney(
            totalRequested,
          )} requested; ${formatMoney(outstanding)} outstanding.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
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
                {slices.map((slice) => (
                  <Cell key={slice.name} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip content={SliceTooltip} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      <dl className="funding-summary__totals">
        <div className="funding-summary__row">
          <dt>Total requested</dt>
          <dd>{formatMoney(totalRequested)}</dd>
        </div>
        <div className={rowClass(hovered === 0)}>
          <dt>
            <span className="funding-summary__swatch" style={{ background: slices[0].color }} />
            Received
          </dt>
          <dd>{formatMoney(totalReceived)}</dd>
        </div>
        <div className={rowClass(hovered === 1)}>
          <dt>
            <span className="funding-summary__swatch" style={{ background: slices[1].color }} />
            Outstanding
          </dt>
          <dd>{formatMoney(outstanding)}</dd>
        </div>
      </dl>
    </section>
  );
}

function rowClass(isHovered: boolean): string {
  return isHovered
    ? "funding-summary__row funding-summary__row--active"
    : "funding-summary__row";
}

function SliceTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) {
    return null;
  }
  const slice = payload[0].payload as Slice;
  return (
    <div className="chart-tooltip">
      <span className="funding-summary__swatch" style={{ background: slice.color }} />
      <strong>{slice.name}</strong> {formatMoney(slice.amount)}
      <span className="muted muted--inline">{slice.percent.toFixed(1)}%</span>
    </div>
  );
}
