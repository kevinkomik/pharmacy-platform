import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, test } from 'vitest'
import { tokens } from '../auth/tokens'
import { queryClient } from '../queryClient'
import { makeReportSummary } from '../test/fixtures'
import { renderApp, renderRoute } from '../test/render'
import { buyerMe, server, staffMe } from '../test/server'
import ReportsPage from './ReportsPage'

beforeEach(() => {
  localStorage.clear()
  queryClient.clear()
})

/** Названия препаратов в таблице топ-10 в текущем порядке. */
function topNames(): string[] {
  const table = screen.getByRole('table')
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent ?? '')
}

test('рисует сводку из MSW: карточки, график и топ-10', async () => {
  renderRoute(<ReportsPage />)

  expect(await screen.findByText('Заказов за период')).toBeInTheDocument()
  expect(screen.getByText('2 840 ₽')).toBeInTheDocument()
  expect(screen.getByText('947 ₽')).toBeInTheDocument()
  expect(screen.getByText('Парацетамол')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Выручка/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Скачать CSV/ })).toBeInTheDocument()
  // Recharts рисует svg только когда у контейнера есть размер
  expect(document.querySelector('.recharts-bar')).toBeInTheDocument()
  expect(document.querySelector('.recharts-pie')).toBeInTheDocument()
})

test('сортировка топ-10 по клику на заголовок', async () => {
  renderRoute(<ReportsPage />)
  await screen.findByText('Парацетамол')

  // по умолчанию сервер отдал порядок по выручке
  expect(topNames()).toEqual(['Ибупрофен', 'Парацетамол', 'Кагоцел'])

  await userEvent.click(screen.getByRole('button', { name: /Продано/ }))
  expect(topNames()).toEqual(['Парацетамол', 'Ибупрофен', 'Кагоцел'])

  // повторный клик переворачивает порядок
  await userEvent.click(screen.getByRole('button', { name: /Продано/ }))
  expect(topNames()).toEqual(['Кагоцел', 'Ибупрофен', 'Парацетамол'])
})

test('период из адреса уходит в запрос, смена даты перезапрашивает', async () => {
  const requested: string[] = []
  server.use(
    http.get('*/api/manager/reports/summary/', ({ request }) => {
      requested.push(new URL(request.url).search)
      return HttpResponse.json(makeReportSummary())
    }),
  )

  renderRoute(<ReportsPage />, '/?date_from=2026-12-01&date_to=2026-12-10')
  await screen.findByText('Заказов за период')
  expect(new URLSearchParams(requested[0]).get('date_from')).toBe('2026-12-01')

  fireEvent.change(screen.getByLabelText(/^С/), { target: { value: '2026-12-05' } })

  await waitFor(() =>
    expect(requested.some((search) => search.includes('date_from=2026-12-05'))).toBe(true),
  )
})

test('без периода в адресе берутся последние 30 дней', async () => {
  let requested = ''
  server.use(
    http.get('*/api/manager/reports/summary/', ({ request }) => {
      requested = new URL(request.url).search
      return HttpResponse.json(makeReportSummary())
    }),
  )

  renderRoute(<ReportsPage />)
  await screen.findByText('Заказов за период')

  const params = new URLSearchParams(requested)
  expect(params.get('date_from')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(params.get('date_to')).toMatch(/^\d{4}-\d{2}-\d{2}$/)

  const from = new Date(`${params.get('date_from')}T00:00:00`)
  const to = new Date(`${params.get('date_to')}T00:00:00`)
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1
  expect(days).toBe(30)
})

test('покупателю отчёты недоступны', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(http.get('*/api/auth/me/', () => HttpResponse.json(buyerMe)))

  renderApp(['/manager/reports'])

  expect(await screen.findByRole('heading', { name: 'Нет доступа' })).toBeInTheDocument()
  expect(screen.queryByText('Заказов за период')).not.toBeInTheDocument()
})

test('сотрудник видит отчёты', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(http.get('*/api/auth/me/', () => HttpResponse.json(staffMe)))

  renderApp(['/manager/reports'])

  expect(await screen.findByRole('heading', { name: 'Отчёты' })).toBeInTheDocument()
})
