import React from 'react';
import { formatBytes } from '../utils/formatBytes';

const MAX_ROWS = 10;

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    name?: unknown;
    value?: unknown;
    color?: string;
    payload?: { title?: string; label?: string };
  }>;
  /** Largest first, for charts whose series have no order of their own. */
  sorted?: boolean;
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({ active, payload, sorted }) => {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload;
  const rows = payload.filter(({ value }) => value != null);
  if (sorted) rows.sort((a, b) => Number(b.value) - Number(a.value));

  return (
    <div className="chart-tooltip">
      <strong>{point?.title ?? point?.label}</strong>
      {payload.length === 1
        ? formatBytes(Number(payload[0].value ?? 0))
        : rows.slice(0, MAX_ROWS).map(({ name, value, color }) => (
            <span key={String(name)}>
              <i style={{ background: color }} />
              {String(name)}
              <b>{formatBytes(Number(value))}</b>
            </span>
          ))}
      {rows.length > MAX_ROWS && <span>and {rows.length - MAX_ROWS} more</span>}
    </div>
  );
};
