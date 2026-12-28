'use client';

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip } from './chart-frame';
import { CHART_INK, SERIES_COLORS } from './palette';

export interface Axis {
  label: string;
  format: (value: number) => string;
}

export function ScatterPlot({
  description,
  points,
  x,
  y,
  height = 280,
}: {
  description: string;
  points: { label: string; x: number; y: number }[];
  x: Axis;
  y: Axis;
  height?: number;
}) {
  const axis = { tickLine: false, tick: { fontSize: 12, fill: CHART_INK.text }, tickCount: 5 };
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{y.label}</p>
      <div role="img" aria-label={description} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={CHART_INK.grid} />
            <XAxis
              type="number"
              dataKey="x"
              domain={['auto', 'auto']}
              tickFormatter={x.format}
              {...axis}
              axisLine={{ stroke: CHART_INK.grid }}
            />
            <YAxis
              type="number"
              dataKey="y"
              domain={['auto', 'auto']}
              tickFormatter={y.format}
              width={48}
              {...axis}
              axisLine={false}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as
                  { label: string; x: number; y: number } | undefined;
                if (!active || !point) return null;
                return (
                  <ChartTooltip
                    title={point.label}
                    rows={[
                      { label: x.label, value: x.format(point.x) },
                      { label: y.label, value: y.format(point.y) },
                    ]}
                  />
                );
              }}
            />
            <Scatter
              data={points}
              isAnimationActive={false}
              fill={SERIES_COLORS[0]}
              fillOpacity={0.55}
              stroke={CHART_INK.surface}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-right text-xs text-muted">{x.label}</p>
    </div>
  );
}
