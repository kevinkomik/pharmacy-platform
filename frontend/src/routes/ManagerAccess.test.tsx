import { http, HttpResponse } from 'msw'
import { beforeEach, expect, test } from 'vitest'
import { screen } from '@testing-library/react'
import { tokens } from '../auth/tokens'
import { queryClient } from '../queryClient'
import { buyerMe, server, staffMe } from '../test/server'
import { renderApp } from '../test/render'

beforeEach(() => {
  localStorage.clear()
  queryClient.clear()
})

test('покупатель не попадает в раздел персонала', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(http.get('*/api/auth/me/', () => HttpResponse.json(buyerMe)))

  renderApp(['/manager/orders'])

  expect(await screen.findByRole('heading', { name: 'Нет доступа' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Заказы аптеки' })).not.toBeInTheDocument()
})

test('сотрудник аптеки видит рабочее место', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(http.get('*/api/auth/me/', () => HttpResponse.json(staffMe)))

  renderApp(['/manager/orders'])

  expect(await screen.findByRole('heading', { name: 'Заказы аптеки' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'В витрину' })).toHaveAttribute('href', '/')
})

test('неизвестный адрес витрины показывает 404', async () => {
  renderApp(['/nope'])

  expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeInTheDocument()
})
