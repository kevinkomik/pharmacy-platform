import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TopProduct } from '../api/client'
import { downloadOrdersCsv, reportSummaryQuery, type Period } from '../api/reports'
import { tokens } from '../auth/tokens'
import { formatDay, formatPrice } from '../lib/format'

// По умолчанию показываем последние 30 дней — столько же берёт сервер
const DEFAULT_PERIOD_DAYS = 30

const STATUS_COLORS = ['#1f6feb', '#1a7f37', '#bf8700', '#8250df', '#0d9488', '#cf222e']

function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function defaultPeriod(): Required<Period> {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - (DEFAULT_PERIOD_DAYS - 1))
  return { date_from: isoDay(from), date_to: isoDay(to) }
}

type SortKey = 'quantity' | 'revenue'

/** Топ-10 сервер отдаёт по выручке; по количеству и по выручке умеем сортировать на клиенте. */
function sortTopProducts(rows: TopProduct[], key: SortKey, desc: boolean): TopProduct[] {
  return [...rows].sort((a, b) => {
    const left = key === 'quantity' ? a.quantity : Number(a.revenue)
    const right = key === 'quantity' ? b.quantity : Number(b.revenue)
    return desc ? right - left : left - right
  })
}

export default function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const fallback = useMemo(() => defaultPeriod(), [])
  const period: Required<Period> = {
    date_from: searchParams.get('date_from') ?? fallback.date_from,
    date_to: searchParams.get('date_to') ?? fallback.date_to,
  }

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    reportSummaryQuery(period),
  )

  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'revenue', desc: true })

  const csv = useMutation({
    mutationFn: () => downloadOrdersCsv(period, tokens.access()),
  })

  function updatePeriod(name: 'date_from' | 'date_to', value: string) {
    setSearchParams({ ...period, [name]: value })
  }

  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key ? { key, desc: !prev.desc } : { key, desc: true },
    )
  }

  const topProducts = sortTopProducts(data?.top_products ?? [], sort.key, sort.desc)
  // Recharts ждёт числа: строки из Decimal переводим только для показа
  const revenueByDay = (data?.revenue_by_day ?? []).map((point) => ({
    date: point.date,
    orders: point.orders,
    revenue: Number(point.revenue),
  }))

  return (
    <section className="workplace-page">
      <h1>Отчёты</h1>

      <div className="toolbar">
        <label className="filter">
          С{' '}
          <input
            type="date"
            value={period.date_from}
            max={period.date_to}
            onChange={(event) => updatePeriod('date_from', event.target.value)}
          />
        </label>
        <label className="filter">
          По{' '}
          <input
            type="date"
            value={period.date_to}
            min={period.date_from}
            onChange={(event) => updatePeriod('date_to', event.target.value)}
          />
        </label>
        <button type="button" onClick={() => void csv.mutate()} disabled={csv.isPending}>
          {csv.isPending ? 'Готовим файл…' : 'Скачать CSV'}
        </button>
      </div>

      {csv.error && (
        <p className="error" role="alert">
          Не удалось выгрузить CSV: {csv.error.message}
        </p>
      )}

      {isPending ? (
        <p className="muted">Загрузка…</p>
      ) : isError ? (
        <div className="load-error" role="alert">
          <p>Не удалось загрузить отчёт: {error.message}</p>
          <button type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        <div className={isPlaceholderData ? 'stale' : undefined}>
          <div className="cards">
            <div className="card metric">
              <span className="muted small">Заказов за период</span>
              <b>{data.orders_total}</b>
            </div>
            <div className="card metric">
              <span className="muted small">Выручка</span>
              <b>{formatPrice(data.revenue_total)}</b>
            </div>
            <div className="card metric">
              <span className="muted small">Средний чек</span>
              <b>{formatPrice(data.average_order)}</b>
            </div>
          </div>

          <h2>Выручка по дням</h2>
          {revenueByDay.length === 0 ? (
            <p className="muted">За выбранный период заказов не было.</p>
          ) : (
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueByDay}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={formatDay} />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(label) => formatDay(String(label))}
                    formatter={(value) => formatPrice(String(value))}
                  />
                  <Bar dataKey="revenue" name="Выручка" fill="#1f6feb" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <h2>Заказы по статусам</h2>
          {data.orders_by_status.length === 0 ? (
            <p className="muted">Статусов за период нет.</p>
          ) : (
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.orders_by_status}
                    dataKey="orders"
                    nameKey="status_display"
                    outerRadius={100}
                    label
                  >
                    {data.orders_by_status.map((point, index) => (
                      <Cell key={point.status} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <h2>Топ-10 препаратов</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Препарат</th>
                  <th
                    aria-sort={
                      sort.key === 'quantity'
                        ? sort.desc
                          ? 'descending'
                          : 'ascending'
                        : 'none'
                    }
                  >
                    <button type="button" className="sort" onClick={() => toggleSort('quantity')}>
                      Продано, шт.{sort.key === 'quantity' ? (sort.desc ? ' ▼' : ' ▲') : ''}
                    </button>
                  </th>
                  <th
                    aria-sort={
                      sort.key === 'revenue' ? (sort.desc ? 'descending' : 'ascending') : 'none'
                    }
                  >
                    <button type="button" className="sort" onClick={() => toggleSort('revenue')}>
                      Выручка{sort.key === 'revenue' ? (sort.desc ? ' ▼' : ' ▲') : ''}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((row) => (
                  <tr key={row.product_id}>
                    <td>{row.product_name}</td>
                    <td>{row.quantity}</td>
                    <td>{formatPrice(row.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
