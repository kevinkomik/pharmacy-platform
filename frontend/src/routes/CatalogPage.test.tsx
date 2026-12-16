import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { makePage, makeProduct } from '../test/fixtures'
import { renderRoute } from '../test/render'
import { server } from '../test/server'
import CatalogPage from './CatalogPage'

test('показывает препараты, форму, рецепт и количество найденных', async () => {
  renderRoute(<CatalogPage />)

  expect(await screen.findByText('Парацетамол')).toBeInTheDocument()
  expect(screen.getByText('Кетопрофен')).toBeInTheDocument()
  expect(screen.getByText('Найдено: 2')).toBeInTheDocument()
  expect(screen.getByText('89 ₽')).toBeInTheDocument()
  // значок рецептурного препарата есть только у одного из двух
  expect(screen.getByText('По рецепту')).toBeInTheDocument()
})

test('передаёт фильтры из адреса в запрос к API', async () => {
  let requested = ''
  server.use(
    http.get('*/api/catalog/products/', ({ request }) => {
      requested = new URL(request.url).search
      return HttpResponse.json({ count: 0, next: null, previous: null, results: [] })
    }),
  )
  renderRoute(
    <CatalogPage />,
    '/?category=painkillers&form=tablets&prescription=true&ordering=-price',
  )

  expect(await screen.findByText(/Ничего не найдено/)).toBeInTheDocument()
  const params = new URLSearchParams(requested)
  expect(params.get('category')).toBe('painkillers')
  expect(params.get('form')).toBe('tablets')
  expect(params.get('prescription')).toBe('true')
  expect(params.get('ordering')).toBe('-price')
})

test('сортировка меняет адрес и сбрасывает страницу', async () => {
  renderRoute(<CatalogPage />, '/?page=2')
  await screen.findByText('Парацетамол')

  await userEvent.selectOptions(screen.getByLabelText('Сортировка'), 'price')

  expect(screen.getByTestId('location')).toHaveTextContent('/?ordering=price')
})

test('при ошибке сервера показывает сообщение и кнопку повтора', async () => {
  server.use(
    http.get('*/api/catalog/products/', () =>
      HttpResponse.json({ detail: 'Сервис недоступен' }, { status: 503 }),
    ),
  )
  renderRoute(<CatalogPage />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Сервис недоступен')
  expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
})

test('набор текста с задержкой 300 мс уходит одним запросом', async () => {
  const requested: string[] = []
  server.use(
    http.get('*/api/catalog/products/', ({ request }) => {
      requested.push(new URL(request.url).search)
      return HttpResponse.json(makePage([makeProduct()]))
    }),
  )
  renderRoute(<CatalogPage />)
  await screen.findByText('Парацетамол')
  const before = requested.length

  // три изменения подряд: в сеть должен уйти только итоговый текст
  const input = screen.getByLabelText('Поиск')
  fireEvent.change(input, { target: { value: 'к' } })
  fireEvent.change(input, { target: { value: 'каг' } })
  fireEvent.change(input, { target: { value: 'кагоцел' } })
  expect(requested.length).toBe(before)

  await waitFor(() => expect(requested.length).toBe(before + 1), { timeout: 2000 })
  expect(new URLSearchParams(requested[before]).get('q')).toBe('кагоцел')
  // в адрес уходит уже итоговое значение, а не промежуточные
  expect(decodeURIComponent(screen.getByTestId('location').textContent ?? '')).toBe('/?q=кагоцел')
})
