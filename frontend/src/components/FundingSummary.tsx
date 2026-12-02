import { formatMoney } from "../format";
import type { DecimalString } from "../types";
import { SummaryPie } from "./SummaryPie";

/** Money as whole cents, so the subtraction can't drift. */
function toCents(value: DecimalString): number {
  const parsed: number = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function centsToDecimal(cents: number): DecimalString {
  return (cents / 100).toFixed(2);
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
  const requestedCents: number = toCents(totalRequested);
  const receivedCents: number = toCents(totalReceived);
  const outstandingCents: number = Math.max(0, requestedCents - receivedCents);
  const outstanding: DecimalString = centsToDecimal(outstandingCents);

  return (
    <SummaryPie
      title="Funding Summary"
      // Only three lines to list, so they're set larger to fill the panel
      // beside the taller People Served chart.
      className="summary-pie--large"
      slices={
        requestedCents === 0
          ? []
          : [
              {
                name: "Received",
                value: receivedCents / 100,
                display: formatMoney(totalReceived),
                color: "var(--brand)",
              },
              {
                name: "Outstanding",
                value: outstandingCents / 100,
                display: formatMoney(outstanding),
                color: "var(--muted)",
              },
            ]
      }
      total={{ label: "Total requested", display: formatMoney(totalRequested) }}
      emptyMessage="No funding recorded yet."
      description={`${formatMoney(totalReceived)} received of ${formatMoney(
        totalRequested,
      )} requested; ${formatMoney(outstanding)} outstanding.`}
    />
  );
}
