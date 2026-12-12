import type { HourlyUsageResponse } from '../services/api';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const LOOKBACK_HOURS = 24 * 30;

const MAX_WEEKS = 5;

export const RANGES = [
  { value: '6h', hours: 6 },
  { value: '12h', hours: 12 },
  { value: '24h', hours: 24 },
  { value: '7d', hours: 24 * 7 },
  { value: '30d', hours: LOOKBACK_HOURS },
] as const;

export type RangeValue = (typeof RANGES)[number]['value'];
export type Grouping = 'hourly' | 'daily';

export interface Buckets {
  starts: number[];
  step: number;
}

export interface ClientSeries {
  id: string;
  name: string;
  values: number[];
  total: number;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// The API reports the bytes moved in the hour that ends at each timestamp,
// so a point belongs to the bucket containing the start of that hour.
const hourStart = (timestamp: string) => new Date(timestamp).getTime() - HOUR_MS;

/** Start time (UTC ms) of every hour or day in the range. Days follow the chosen UTC offset. */
export const getBuckets = (hours: number, grouping: Grouping, now: number, offsetMs: number): Buckets => {
  const step = grouping === 'hourly' ? HOUR_MS : DAY_MS;
  const count = grouping === 'hourly' ? hours : hours / 24;
  const last =
    grouping === 'hourly'
      ? Math.floor(now / HOUR_MS) * HOUR_MS - HOUR_MS
      : Math.floor((now + offsetMs) / DAY_MS) * DAY_MS - offsetMs;
  return { step, starts: Array.from({ length: count }, (_, i) => last - (count - 1 - i) * step) };
};

/** One series per client, in the order the API returns them so each client keeps its color. */
export const getClientSeries = (usage: HourlyUsageResponse[], { starts, step }: Buckets): ClientSeries[] =>
  usage.map((client) => {
    const values = starts.map(() => 0);
    client.dataPoints.forEach((point) => {
      const index = Math.floor((hourStart(point.timestamp) - starts[0]) / step);
      if (index >= 0 && index < values.length) values[index] += point.bytesTransferred;
    });
    return {
      id: String(client.clientId),
      name: client.clientName,
      values,
      total: values.reduce((sum, value) => sum + value, 0),
    };
  });

export interface ClientShare {
  id: string;
  name: string;
  total: number;
  percent: number;
  /** Position in the API response, so a client keeps the color it has in the other charts. */
  index: number;
}

/** Each client's share of everything loaded, whatever time range is selected. Largest first. */
export const getClientShares = (usage: HourlyUsageResponse[]): ClientShare[] => {
  const clients = usage.map((client, index) => ({
    id: String(client.clientId),
    name: client.clientName,
    total: client.dataPoints.reduce((sum, point) => sum + point.bytesTransferred, 0),
    index,
  }));
  const total = clients.reduce((sum, client) => sum + client.total, 0);
  return clients
    .map((client) => ({ ...client, percent: total ? (client.total / total) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
};

export interface Week {
  key: string;
  name: string;
  /** Position in the gradient: 0 is the oldest week shown, 1 is this week. */
  age: number;
}

export interface WeeklyComparison {
  /** Oldest first. */
  weeks: Week[];
  /** One row per weekday, with each week's total under its key. Days without full data are null. */
  days: ({ label: string } & Record<string, number | string | null>)[];
  total: number;
}

const weekName = (weeksAgo: number) =>
  weeksAgo === 0 ? 'This week' : weeksAgo === 1 ? 'Last week' : `${weeksAgo} weeks ago`;

export const compareWeeks = (
  usage: HourlyUsageResponse[],
  now: number,
  offsetMs: number,
): WeeklyComparison => {
  const today = Math.floor((now + offsetMs) / DAY_MS);
  const weekday = (new Date(today * DAY_MS).getUTCDay() + 6) % 7;
  const monday = today - weekday;
  // The oldest day is usually cut off partway by the 30-day window, so start at the next full one.
  const firstFullDay = Math.ceil((now - LOOKBACK_HOURS * HOUR_MS + offsetMs) / DAY_MS);

  const totals = new Map<number, number>();
  usage.forEach((client) =>
    client.dataPoints.forEach((point) => {
      const day = Math.floor((hourStart(point.timestamp) + offsetMs) / DAY_MS);
      totals.set(day, (totals.get(day) ?? 0) + point.bytesTransferred);
    }),
  );

  const count = Math.min(MAX_WEEKS, Math.ceil((monday + 7 - firstFullDay) / 7));
  const weeks = Array.from({ length: count }, (_, i) => {
    const weeksAgo = count - 1 - i;
    return { key: `week${weeksAgo}`, name: weekName(weeksAgo), age: i / (count - 1), weeksAgo };
  });

  let total = 0;
  const days = DAY_LABELS.map((label, i) => {
    const row: WeeklyComparison['days'][number] = { label };
    weeks.forEach(({ key, weeksAgo }) => {
      const day = monday - weeksAgo * 7 + i;
      const value = day < firstFullDay || day > today ? null : (totals.get(day) ?? 0);
      row[key] = value;
      total += value ?? 0;
    });
    return row;
  });

  return { weeks, days, total };
};

/** Largest value, or 0 when empty. A spread into Math.max overflows the stack on long lists. */
export const maxOf = (values: number[]): number => values.reduce((max, value) => Math.max(max, value), 0);

/** Axis ticks on round binary sizes (200 MB, 1 GB), from zero to just above the largest value. */
export const byteTicks = (max: number): number[] => {
  if (max <= 0) return [0, 1024 ** 2];
  const unit = 1024 ** Math.floor(Math.log(max) / Math.log(1024));
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find((size) => max <= size * unit * 4)!;
  const count = Math.ceil(max / (step * unit));
  return Array.from({ length: count + 1 }, (_, i) => i * step * unit);
};
