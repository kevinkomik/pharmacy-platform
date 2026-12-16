import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { makeOrder, makeOrderPage } from '../test/fixtures'
import { renderRoute } from '../test/render'
import { server } from '../test/server'
import OrdersPage from './OrdersPage'

test('показывает заказы покупателя', async () => {
  server.use(
    http.get('*/api/orders/', () =>
      HttpResponse.json(
        makeOrderPage([makeOrder(), makeOrder({ id: 2, status: 'done', status_display: 'Выдан' })]),
      ),
    ),
  )

  renderRoute(<OrdersPage />)

  expect(await screen.findByRole('link', { name: 'Заказ №1' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Заказ №2' })).toBeInTheDocument()
  expect(screen.getByText('Выдан')).toBeInTheDocument()
})

test('номер страницы приходит из адреса', async () => {
  let requested = ''
  server.use(
    http.get('*/api/orders/', ({ request }) => {
      requested = new URL(request.url).search
      return HttpResponse.json(makeOrderPage([]))
    }),
  )

  renderRoute(<OrdersPage />, '/?page=3')

  expect(await screen.findByText(/Заказов пока нет/)).toBeInTheDocument()
  expect(new URLSearchParams(requested).get('page')).toBe('3')
})

test('при ошибке показывает сообщение и кнопку повтора', async () => {
  server.use(
    http.get('*/api/orders/', () =>
      HttpResponse.json({ detail: 'Сервис недоступен' }, { status: 503 }),
    ),
  )

  renderRoute(<OrdersPage />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Сервис недоступен')
  expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
})
