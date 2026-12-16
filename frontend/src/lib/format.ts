const priceFormat = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
})

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit' })

// DRF отдаёт Decimal строкой ("199.00"): число нужно только для показа, считает деньги сервер
export function formatPrice(value: string): string {
  return priceFormat.format(Number(value))
}

export function formatDate(value: string): string {
  return dateFormat.format(new Date(value))
}

/** День отчёта приходит как «2026-12-01». Полночь ставим локальную, иначе дата съезжает на день. */
export function formatDay(value: string): string {
  return dayFormat.format(new Date(`${value}T00:00:00`))
}
