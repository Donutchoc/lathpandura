import { useId, useState } from 'react'
import { cn } from '../../../shared/utils/cn'
import { formatCompact, formatDate, formatMoney, formatNumber } from '../../../shared/utils/format'

/**
 * Net sales of the last 14 days, one column per day (FR-15).
 * One series, so there is no legend: the card title says what is plotted.
 * Every value is also in the table below the chart, so nothing needs a hover.
 */

const WIDTH = 720
const HEIGHT = 240
const PAD = { top: 16, right: 8, bottom: 28, left: 56 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom
const BAR_MAX = 24
const BAR_COLOR = '#2563c9' // brand blue; checked for contrast on white

/** Nice round top of the axis, and three gridline values. */
function axisTicks(max) {
  if (max <= 0) return { top: 1000, ticks: [0, 500, 1000] }
  const magnitude = 10 ** Math.floor(Math.log10(max))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => Math.ceil(max / s) * s >= max && max / s >= 1.5) ?? magnitude * 10
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let value = 0; value <= top + 1; value += top / 4) ticks.push(value)
  return { top, ticks }
}

export function SalesTrendChart({ data }) {
  const [hovered, setHovered] = useState(null)
  const [showTable, setShowTable] = useState(false)
  const titleId = useId()

  const values = data.map((d) => Number(d.netTotal))
  const { top, ticks } = axisTicks(Math.max(...values, 0))
  const band = PLOT_W / Math.max(data.length, 1)
  const barWidth = Math.min(BAR_MAX, band - 8)
  const x = (index) => PAD.left + band * index + band / 2
  const y = (value) => PAD.top + PLOT_H - (Number(value) / top) * PLOT_H
  const point = hovered == null ? null : data[hovered]

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-labelledby={titleId}
          onPointerLeave={() => setHovered(null)}
        >
          <title id={titleId}>Net sales of the last 14 days, in rupees per day</title>

          {ticks.map((value) => (
            <g key={value}>
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(value)} y2={y(value)} stroke="#e2e8f0" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-slate-500 text-[11px] tabular-nums">
                {value === 0 ? '0' : formatCompact(value)}
              </text>
            </g>
          ))}

          {data.map((day, index) => {
            const value = Number(day.netTotal)
            const height = value > 0 ? Math.max(PAD.top + PLOT_H - y(value), 2) : 0
            return (
              <g key={day.day}>
                {/* a wide, invisible target, so the column is easy to hover */}
                <rect
                  x={PAD.left + band * index}
                  y={PAD.top}
                  width={band}
                  height={PLOT_H}
                  fill="transparent"
                  onPointerEnter={() => setHovered(index)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${formatDate(day.day)}: ${formatMoney(day.netTotal)} rupees from ${formatNumber(day.orders)} orders`}
                  className="focus:outline-none"
                />
                {height > 0 && (
                  <rect
                    x={x(index) - barWidth / 2}
                    y={PAD.top + PLOT_H - height}
                    width={barWidth}
                    height={height}
                    rx="4"
                    fill={BAR_COLOR}
                    opacity={hovered == null || hovered === index ? 1 : 0.55}
                    className="pointer-events-none"
                  />
                )}
                {(index % 2 === 0 || index === data.length - 1) && (
                  <text x={x(index)} y={HEIGHT - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">
                    {day.day.slice(8)}/{day.day.slice(5, 7)}
                  </text>
                )}
              </g>
            )
          })}

          <line x1={PAD.left} x2={WIDTH - PAD.right} y1={PAD.top + PLOT_H} y2={PAD.top + PLOT_H} stroke="#cbd5e1" strokeWidth="1" />
        </svg>

        {point && (
          <div
            role="status"
            className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `${((x(hovered) - PAD.left) / PLOT_W) * 84 + 8}%`, top: 0 }}
          >
            <p className="font-semibold tabular-nums text-slate-900">LKR {formatMoney(point.netTotal)}</p>
            <p className="mt-0.5 text-slate-500">
              {formatDate(point.day)} · {formatNumber(point.orders)} order(s)
            </p>
          </div>
        )}
      </div>

      <div className="mt-2 flex justify-end">
        <button type="button" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable} className="text-xs font-medium text-brand-700 hover:underline">
          {showTable ? 'Hide values' : 'Show values as a table'}
        </button>
      </div>
      <div className={cn('overflow-x-auto', !showTable && 'hidden')}>
        <table className="w-full text-sm">
          <caption className="sr-only">Net sales per day for the last 14 days</caption>
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th scope="col" className="py-2 text-left">Day</th>
              <th scope="col" className="py-2 text-right">Orders</th>
              <th scope="col" className="py-2 text-right">Net sales (LKR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((day) => (
              <tr key={day.day}>
                <td className="py-2">{formatDate(day.day)}</td>
                <td className="py-2 text-right tabular-nums">{formatNumber(day.orders)}</td>
                <td className="py-2 text-right tabular-nums">{formatMoney(day.netTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
