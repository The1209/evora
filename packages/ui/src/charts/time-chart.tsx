'use client';

import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartFrame, ChartTooltip, type ChartRow, type Series } from './chart-frame';
import { CHART_INK } from './palette';
import { niceTicks, type TickUnit } from './scale';

export interface TimeSeries extends Series {
  /** `dots` : mesures brutes sous une moyenne mobile. */
  type: 'line' | 'area' | 'bar' | 'stacked-bar' | 'dots';
}

/** Une seule échelle verticale : pour deux unités différentes, utiliser deux graphiques. */
export function TimeChart({
  description,
  series,
  rows,
  format,
  formatTick = format,
  reference,
  height = 240,
  tickUnit,
}: {
  description: string;
  series: TimeSeries[];
  rows: ChartRow[];
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  reference?: { value: number; label: string };
  height?: number;
  tickUnit?: TickUnit;
}) {
  const hasBars = series.some((item) => item.type === 'bar' || item.type === 'stacked-bar');
  const isStacked = series.some((item) => item.type === 'stacked-bar');
  const measured = rows.flatMap((row) => {
    const values = series.map((item) => row.values[item.key]).filter((value) => value != null);
    return isStacked ? [values.reduce((total, value) => total + value, 0)] : values;
  });
  if (!measured.length) {
    return (
      <p
        className="flex items-center justify-center text-sm text-muted"
        style={{ height: Math.min(height, 160) }}
      >
        Aucune mesure sur cette période.
      </p>
    );
  }
  const ticks = niceTicks(reference ? [...measured, reference.value] : measured, hasBars, tickUnit);
  const lastStacked = series.findLast((item) => item.type === 'stacked-bar');
  const lastIndex = (key: string) => rows.findLastIndex((row) => row.values[key] != null);
  return (
    <ChartFrame
      description={description}
      series={series}
      rows={rows}
      format={format}
      height={height}
      note={reference && `${reference.label} : ${format(reference.value)}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={rows}
          margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
          <XAxis
            dataKey="tick"
            tickLine={false}
            axisLine={{ stroke: CHART_INK.grid }}
            tick={{ fontSize: 12, fill: CHART_INK.text }}
            minTickGap={28}
            interval="preserveStartEnd"
          />
          <YAxis
            width={56}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: CHART_INK.text }}
            tickFormatter={formatTick}
            ticks={ticks}
            interval={0}
            domain={[ticks[0]!, ticks.at(-1)!]}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={hasBars ? { fill: CHART_INK.grid, opacity: 0.5 } : { stroke: CHART_INK.text }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ChartRow | undefined;
              if (!active || !row) return null;
              return (
                <ChartTooltip
                  title={row.label}
                  rows={[
                    ...series.map((item) => ({
                      label: item.label,
                      color: item.color,
                      value:
                        row.values[item.key] == null ? 'Absent' : format(row.values[item.key]!),
                    })),
                    ...(reference
                      ? [{ label: reference.label, value: format(reference.value) }]
                      : []),
                  ]}
                />
              );
            }}
          />
          {series.map((item) => {
            const common = {
              dataKey: (row: ChartRow) => row.values[item.key],
              name: item.label,
              isAnimationActive: false,
            };
            if (item.type === 'bar' || item.type === 'stacked-bar') {
              return (
                <Bar
                  key={item.key}
                  {...common}
                  fill={item.color}
                  maxBarSize={24}
                  stackId={item.type === 'stacked-bar' ? 'stack' : undefined}
                  stroke={item.type === 'stacked-bar' ? CHART_INK.surface : undefined}
                  strokeWidth={item.type === 'stacked-bar' ? 1 : 0}
                  radius={item.type === 'bar' || item === lastStacked ? [4, 4, 0, 0] : 0}
                />
              );
            }
            if (item.type === 'area') {
              return (
                <Area
                  key={item.key}
                  {...common}
                  type="linear"
                  stroke={item.color}
                  strokeWidth={2}
                  fill={item.color}
                  fillOpacity={0.1}
                  dot={false}
                />
              );
            }
            if (item.type === 'dots') {
              return (
                <Line
                  key={item.key}
                  {...common}
                  stroke="none"
                  dot={{ r: 2.5, fill: item.color, stroke: 'none' }}
                  activeDot={{ r: 4, fill: item.color }}
                />
              );
            }
            const last = lastIndex(item.key);
            const isMissing = (index: number) => rows[index]?.values[item.key] == null;
            return (
              <Line
                key={item.key}
                {...common}
                type="linear"
                stroke={item.color}
                strokeWidth={2}
                activeDot={{ r: 5, stroke: CHART_INK.surface, strokeWidth: 2 }}
                dot={({ index, cx, cy, key }) =>
                  index === last && cx != null && cy != null ? (
                    <circle
                      key={key}
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill={item.color}
                      stroke={CHART_INK.surface}
                      strokeWidth={2}
                    />
                  ) : cx != null &&
                    cy != null &&
                    !isMissing(index) &&
                    isMissing(index - 1) &&
                    isMissing(index + 1) ? (
                    // Une mesure isolée n'a pas de segment : sans point, elle serait invisible.
                    <circle key={key} cx={cx} cy={cy} r={2.5} fill={item.color} />
                  ) : (
                    <g key={key} />
                  )
                }
              />
            );
          })}
          {reference && (
            <ReferenceLine
              y={reference.value}
              stroke={CHART_INK.text}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
