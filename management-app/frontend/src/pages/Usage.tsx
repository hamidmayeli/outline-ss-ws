import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip } from '../components/ChartTooltip';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { useTimeZone } from '../contexts/TimeZoneContext';
import { api } from '../services/api';
import type { HourlyUsageResponse } from '../services/api';
import { formatBytes } from '../utils/formatBytes';
import {
  byteTicks,
  compareWeeks,
  DAY_MS,
  getBuckets,
  getClientSeries,
  getClientShares,
  HOUR_MS,
  LOOKBACK_HOURS,
  maxOf,
  RANGES,
} from '../utils/usage';
import type { Grouping, RangeValue } from '../utils/usage';
import { useMediaQuery } from '../utils/useMediaQuery';
import './Usage.css';

const RANGE_OPTIONS = RANGES.map(({ value }) => ({ value, label: value }));
const GROUPING_OPTIONS = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
] as const;

const SERIES_COLORS = 8;
// After eight clients the colors repeat, so a dash pattern tells the repeats apart.
const DASHES = ['', '6 4', '2 3'];
const MAX_BARS = 31;

const MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };
const AXIS = { tick: { fill: 'var(--muted)', fontSize: 12 }, tickLine: false } as const;
const X_AXIS = { ...AXIS, axisLine: { stroke: 'var(--line)' } } as const;

const BAR_CURSOR = { fill: 'var(--soft)', stroke: 'none' };
const LINE_CURSOR = { stroke: 'var(--muted)' };

const formatHour = (time: number) => new Date(time).toISOString().slice(11, 16);
const formatDay = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const yAxis = (max: number) => {
  const ticks = byteTicks(max);
  return { ...AXIS, axisLine: false, width: 66, ticks, domain: [0, ticks[ticks.length - 1]], tickFormatter: formatBytes };
};

const weekColor = (age: number) =>
  `color-mix(in oklab, var(--accent) ${Math.round(age * 100)}%, var(--week-oldest))`;

// Repeated colors are faded in the pie, where a dash pattern isn't possible.
const FADES = [100, 60, 35];

const sliceColor = (index: number) => {
  const fade = FADES[Math.floor(index / SERIES_COLORS) % FADES.length];
  return `color-mix(in oklab, var(--series-${(index % SERIES_COLORS) + 1}) ${fade}%, var(--panel))`;
};

export const Usage: React.FC = () => {
  const [usage, setUsage] = useState<HourlyUsageResponse[] | null>(null);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState<RangeValue>('24h');
  const [grouping, setGrouping] = useState<Grouping>('hourly');
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const { offsetMinutes, setOffsetMinutes, options } = useTimeZone();
  const offsetMs = offsetMinutes * 60 * 1000;
  const isPhone = useMediaQuery('(max-width: 760px)');

  // One 30-day request covers every range, so switching range needs no reload.
  const loadUsage = useCallback(
    () =>
      api
        .getHourlyUsage(LOOKBACK_HOURS)
        .then((data) => {
          setUsage(data);
          setNow(Date.now());
          setError('');
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Usage could not be loaded');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const handleRefresh = () => {
    setLoading(true);
    loadUsage();
  };

  const hours = RANGES.find(({ value }) => value === range)!.hours;
  const isHourly = grouping === 'hourly';

  // Daily totals need at least a week to be useful, so the two controls keep each other valid.
  const changeRange = (next: RangeValue) => {
    setRange(next);
    if (next !== '7d' && next !== '30d') setGrouping('hourly');
  };
  const changeGrouping = (next: Grouping) => {
    setGrouping(next);
    if (next === 'daily' && hours <= 24) setRange('7d');
  };

  const buckets = useMemo(() => getBuckets(hours, grouping, now, offsetMs), [hours, grouping, now, offsetMs]);

  const clients = useMemo(
    () =>
      getClientSeries(usage ?? [], buckets).map((client, i) => ({
        ...client,
        color: `var(--series-${(i % SERIES_COLORS) + 1})`,
        dash: DASHES[Math.floor(i / SERIES_COLORS) % DASHES.length],
      })),
    [usage, buckets],
  );
  const ranked = useMemo(() => [...clients].sort((a, b) => b.total - a.total), [clients]);

  const chartData = useMemo(
    () =>
      buckets.starts.map((start, i) => {
        const local = start + offsetMs;
        const row: Record<string, number | string> = {
          start,
          title: isHourly
            ? `${formatDay(local)}, ${formatHour(local)} to ${formatHour(local + HOUR_MS)}`
            : formatDay(local),
          all: clients.reduce((sum, client) => sum + client.values[i], 0),
        };
        clients.forEach((client) => {
          row[`client-${client.id}`] = client.values[i];
        });
        return row;
      }),
    [buckets, clients, isHourly, offsetMs],
  );

  const week = useMemo(() => compareWeeks(usage ?? [], now, offsetMs), [usage, now, offsetMs]);

  const shares = useMemo(
    () =>
      getClientShares(usage ?? []).map((client) => ({
        ...client,
        fill: sliceColor(client.index),
        title: `${client.name}, ${client.percent.toFixed(1)}%`,
      })),
    [usage],
  );
  const slices = shares.filter((client) => client.total > 0);

  if (!usage) {
    return loading ? (
      <div className="state" role="status">
        <div className="spinner" />
        <p>Loading usage…</p>
      </div>
    ) : (
      <div className="state">
        <p className="banner" role="alert">{error}</p>
        <button type="button" className="btn" onClick={handleRefresh}>
          Try again
        </button>
      </div>
    );
  }

  const total = clients.reduce((sum, client) => sum + client.total, 0);
  const visible = clients.filter(({ id }) => !hidden.has(id));
  const weekMax = Math.max(
    ...week.days.flatMap((day) => week.weeks.map(({ key }) => Number(day[key] ?? 0))),
  );

  // Long hourly ranges are labelled once per day, at local midnight.
  const labelDays = !isHourly || hours > 24;
  const timeAxis = {
    ...X_AXIS,
    dataKey: 'start',
    minTickGap: 24,
    ticks:
      isHourly && labelDays
        ? buckets.starts.filter((start) => Math.floor((start + offsetMs) / HOUR_MS) % (DAY_MS / HOUR_MS) === 0)
        : undefined,
    tickFormatter: (start: number) => (labelDays ? formatDay(start + offsetMs) : formatHour(start + offsetMs)),
  };
  const period = `${isHourly ? 'per hour' : 'per day'}, last ${range}`;

  const toggleClient = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const grid = <CartesianGrid vertical={false} stroke="var(--line)" />;
  const totalAxis = yAxis(maxOf(chartData.map(({ all }) => Number(all))));

  const groupingLabel = isHourly ? 'Hourly' : 'Daily';
  const groupingControl = (
    <Segmented label="Group by" options={GROUPING_OPTIONS} value={grouping} onChange={changeGrouping} />
  );
  const rangeControl = (
    <Segmented label="Time range" options={RANGE_OPTIONS} value={range} onChange={changeRange} />
  );
  const timeZoneControl = (
    <select
      className="select"
      aria-label="Time zone"
      value={offsetMinutes}
      onChange={(e) => setOffsetMinutes(Number(e.target.value))}
    >
      {options.map((option) => (
        <option key={option.offsetMinutes} value={option.offsetMinutes}>
          {option.label}
        </option>
      ))}
    </select>
  );
  const refreshControl = (
    <button
      type="button"
      className="btn-icon"
      onClick={handleRefresh}
      disabled={loading}
      aria-label="Refresh"
      title="Refresh"
    >
      <Icon name="refresh" />
    </button>
  );

  return (
    <div className="page usage-page">
      <div className="usage-header">
        <h1>Usage</h1>
        {isPhone ? (
          <>
            <div className="usage-bar">
              <button
                type="button"
                className="usage-bar-more"
                popoverTarget="usage-options"
                aria-label={`${groupingLabel}, more options`}
              >
                {groupingLabel}
                <Icon name="options" size={18} />
              </button>
              {rangeControl}
            </div>
            <div id="usage-options" className="usage-options" popover="auto">
              {groupingControl}
              <div>
                {timeZoneControl}
                {refreshControl}
              </div>
            </div>
          </>
        ) : (
          <div className="usage-controls">
            {groupingControl}
            {rangeControl}
            {timeZoneControl}
            {refreshControl}
          </div>
        )}
      </div>

      {error && <p className="banner" role="alert">{error}</p>}

      {usage.length === 0 ? (
        <div className="panel state">
          <p>No usage data available</p>
        </div>
      ) : (
        <>
          <section className="panel usage-panel" aria-labelledby="share-heading">
            <div>
              <h2 id="share-heading">Share by user</h2>
              <p className="muted">
                All available data, last {LOOKBACK_HOURS / 24} days:{' '}
                {formatBytes(shares.reduce((sum, client) => sum + client.total, 0))}
              </p>
            </div>
            {slices.length === 0 ? (
              <div className="state">
                <p>No data used yet</p>
              </div>
            ) : (
              <div className="share">
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={slices}
                      dataKey="total"
                      nameKey="name"
                      outerRadius="95%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="var(--panel)"
                      strokeWidth={slices.length > 1 ? 2 : 0}
                      isAnimationActive={false}
                    />
                    <Tooltip content={<ChartTooltip />} isAnimationActive={false} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="share-table">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">User</th>
                        <th scope="col">Usage</th>
                        <th scope="col">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shares.map((client) => (
                        <tr key={client.id}>
                          <th scope="row">
                            <span>
                              <i style={{ background: client.fill }} />
                              <span>{client.name}</span>
                            </span>
                          </th>
                          <td>{formatBytes(client.total)}</td>
                          <td>{client.percent.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="panel usage-panel" aria-labelledby="total-heading">
            <div>
              <h2 id="total-heading">All users</h2>
              <p className="usage-total">
                <strong>{formatBytes(total)}</strong> <span className="muted">{period}</span>
              </p>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              {chartData.length <= MAX_BARS ? (
                <BarChart data={chartData} margin={MARGIN} barCategoryGap="12%">
                  {grid}
                  <XAxis {...timeAxis} />
                  <YAxis {...totalAxis} />
                  <Tooltip content={<ChartTooltip />} cursor={BAR_CURSOR} isAnimationActive={false} />
                  <Bar
                    dataKey="all"
                    name="All users"
                    fill="var(--accent)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={56}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : (
                <AreaChart data={chartData} margin={MARGIN}>
                  {grid}
                  <XAxis {...timeAxis} />
                  <YAxis {...totalAxis} />
                  <Tooltip content={<ChartTooltip />} cursor={LINE_CURSOR} isAnimationActive={false} />
                  <Area
                    dataKey="all"
                    name="All users"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    fill="var(--accent)"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </section>

          <section className="panel usage-panel" aria-labelledby="per-user-heading">
            <div className="usage-panel-header">
              <div>
                <h2 id="per-user-heading">Per user</h2>
                <p className="muted">{period}</p>
              </div>
              <div className="usage-controls">
                <button type="button" className="btn" onClick={() => setHidden(new Set())} disabled={hidden.size === 0}>
                  Show all
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setHidden(new Set(clients.map(({ id }) => id)))}
                  disabled={visible.length === 0}
                >
                  Hide all
                </button>
              </div>
            </div>
            <div className="per-user">
              {visible.length === 0 ? (
                <div className="state">
                  <p>Pick a user to see their usage.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <LineChart data={chartData} margin={MARGIN}>
                    {grid}
                    <XAxis {...timeAxis} />
                    <YAxis {...yAxis(maxOf(visible.flatMap(({ values }) => values)))} />
                    <Tooltip content={<ChartTooltip sorted />} cursor={LINE_CURSOR} isAnimationActive={false} />
                    {visible.map((client) => (
                      <Line
                        key={client.id}
                        dataKey={`client-${client.id}`}
                        name={client.name}
                        stroke={client.color}
                        strokeWidth={2}
                        strokeDasharray={client.dash}
                        dot={false}
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              )}
              <div className="user-list" role="group" aria-label="Users shown in the chart">
                {ranked.map((client) => (
                  <label key={client.id} className="user-row">
                    <input
                      type="checkbox"
                      checked={!hidden.has(client.id)}
                      onChange={() => toggleClient(client.id)}
                    />
                    <svg aria-hidden="true" width="22" height="4">
                      <path d="M0 2h22" stroke={client.color} strokeWidth="4" strokeDasharray={client.dash} />
                    </svg>
                    <span className="user-name">{client.name}</span>
                    <span className="user-value">{formatBytes(client.total)}</span>
                    <span className="user-value muted">
                      {total ? ((client.total / total) * 100).toFixed(1) : '0.0'}%
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </section>

          <section className="panel usage-panel" aria-labelledby="weekly-heading">
            <div className="usage-panel-header">
              <div>
                <h2 id="weekly-heading">Weekly comparison</h2>
                <p className="muted">Daily usage for all users, {formatBytes(week.total)} in total</p>
              </div>
              <div className="legend">
                {week.weeks.map(({ key, name, age }) => (
                  <span key={key}>
                    <i style={{ background: weekColor(age) }} />
                    {name}
                  </span>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={week.days} margin={MARGIN} barGap={1} barCategoryGap="14%">
                {grid}
                <XAxis {...X_AXIS} dataKey="label" interval={0} />
                <YAxis {...yAxis(weekMax)} />
                <Tooltip content={<ChartTooltip />} cursor={BAR_CURSOR} isAnimationActive={false} />
                {week.weeks.map(({ key, name, age }) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={name}
                    fill={weekColor(age)}
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </section>
        </>
      )}
    </div>
  );
};
