import { queryOptions } from '@tanstack/react-query'
import { api, toApiError } from './client'

export type Period = { date_from?: string; date_to?: string }

/** Модуль М4: сводка за период. Период приходит из адреса страницы отчётов. */
export const reportSummaryQuery = (period: Period) =>
  queryOptions({
    queryKey: ['manager', 'reports', 'summary', period],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/manager/reports/summary/', {
        params: { query: period },
        signal,
      })
      if (error) throw toApiError(response, error)
      return data
    },
  })

/** CSV скачиваем сами через fetch: нужен заголовок Authorization, обычная ссылка его не отправит. */
export async function downloadOrdersCsv(period: Period, accessToken: string | null) {
  const params = new URLSearchParams()
  if (period.date_from) params.set('date_from', period.date_from)
  if (period.date_to) params.set('date_to', period.date_to)
  const response = await fetch(
    new URL(`/api/manager/reports/orders.csv?${params}`, window.location.origin),
    { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} },
  )
  if (!response.ok) throw toApiError(response, null)
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `orders_${period.date_from ?? 'all'}_${period.date_to ?? 'all'}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
