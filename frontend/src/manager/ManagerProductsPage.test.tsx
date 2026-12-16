import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, test } from 'vitest'
import { makeProduct } from '../test/fixtures'
import { renderRoute } from '../test/render'
import { server } from '../test/server'
import ManagerProductsPage from './ManagerProductsPage'
import { emptyProductValues, productFormData } from './productSchema'

beforeEach(() => {
  localStorage.clear()
})

/** Заполняет обязательные поля формы препарата. */
async function fillMainFields(values: { name: string; sku: string; slug: string; price: string }) {
  await userEvent.type(screen.getByLabelText('Название'), values.name)
  await userEvent.type(screen.getByLabelText('Артикул'), values.sku)
  await userEvent.type(screen.getByLabelText('Адрес в URL'), values.slug)
  await userEvent.selectOptions(screen.getByLabelText('Категория'), '1')
  await userEvent.selectOptions(screen.getByLabelText('Производитель'), '1')
  await userEvent.type(screen.getByLabelText('Действующее вещество'), 'Кагоцел')
  await userEvent.type(screen.getByLabelText('Цена, ₽'), values.price)
  await userEvent.clear(screen.getByLabelText('Остаток, шт.'))
  await userEvent.type(screen.getByLabelText('Остаток, шт.'), '58')
}

test('показывает препараты из каталога персонала', async () => {
  renderRoute(<ManagerProductsPage />)

  expect(await screen.findByText('Парацетамол')).toBeInTheDocument()
  expect(screen.getByText('Кетопрофен')).toBeInTheDocument()
  expect(screen.getByText('APT-003')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Добавить препарат' })).toBeInTheDocument()
})

test('поиск уходит в запрос и сбрасывает страницу', async () => {
  const requested: string[] = []
  server.use(
    http.get('*/api/manager/products/', ({ request }) => {
      requested.push(new URL(request.url).search)
      return HttpResponse.json({ count: 0, next: null, previous: null, results: [] })
    }),
  )

  renderRoute(<ManagerProductsPage />, '/?page=2')
  await screen.findByText(/Препаратов не найдено/)

  await userEvent.type(screen.getByLabelText('Поиск'), 'кагоцел')

  await waitFor(() => expect(requested.some((search) => search.includes('search='))).toBe(true))
  const last = new URLSearchParams(requested[requested.length - 1])
  expect(last.get('search')).toBe('кагоцел')
  expect(last.get('page')).toBe('1')
  // задержка ввода сбрасывает страницу, иначе легко уехать на пустую
  expect(screen.getByTestId('location')).not.toHaveTextContent('page=')
})

test('форма правки заполнена данными препарата и шлёт multipart', async () => {
  const captured: { body?: FormData } = {}
  server.use(
    http.patch('*/api/manager/products/:slug/', async ({ request }) => {
      captured.body = await request.formData()
      return HttpResponse.json(makeProduct())
    }),
  )

  renderRoute(<ManagerProductsPage />)
  await screen.findByText('Парацетамол')

  const rows = screen.getAllByRole('row')
  await userEvent.click(within(rows[1]).getByRole('button', { name: 'Изменить' }))

  const price = screen.getByLabelText('Цена, ₽')
  expect(price).toHaveValue('89.00')

  await userEvent.clear(price)
  await userEvent.type(price, '95.50')
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

  await waitFor(() => expect(captured.body).toBeDefined())
  expect(captured.body?.get('price')).toBe('95.50')
  expect(captured.body?.get('name')).toBe('Парацетамол')
  expect(captured.body?.get('prescription')).toBe('false')
  // фото не выбирали — пустое поле не отправляем, иначе PATCH затрёт картинку
  expect(captured.body?.get('image')).toBeNull()
})

test('создание препарата отправляется multipart-ом', async () => {
  const captured: { body?: FormData; contentType?: string | null } = {}
  server.use(
    http.post('*/api/manager/products/', async ({ request }) => {
      captured.contentType = request.headers.get('content-type')
      captured.body = await request.formData()
      return HttpResponse.json(makeProduct({ name: 'Кагоцел' }), { status: 201 })
    }),
  )

  renderRoute(<ManagerProductsPage />)
  await screen.findByText('Парацетамол')
  await userEvent.click(screen.getByRole('button', { name: 'Добавить препарат' }))

  await fillMainFields({ name: 'Кагоцел', sku: 'APT-027', slug: 'apt-027', price: '410.00' })
  await userEvent.click(screen.getByRole('button', { name: 'Создать препарат' }))

  await waitFor(() => expect(captured.body).toBeDefined())
  // Content-Type с boundary ставит сам браузер: клиент его не задаёт
  expect(captured.contentType).toMatch(/^multipart\/form-data; boundary=/)
  expect(captured.body?.get('name')).toBe('Кагоцел')
  expect(captured.body?.get('price')).toBe('410.00')
  expect(captured.body?.get('stock')).toBe('58')
  expect(captured.body?.get('prescription')).toBe('false')
})

test('выбранное фото показывается в предпросмотре без загрузки на сервер', async () => {
  renderRoute(<ManagerProductsPage />)
  await screen.findByText('Парацетамол')
  await userEvent.click(screen.getByRole('button', { name: 'Добавить препарат' }))

  await userEvent.upload(
    screen.getByLabelText('Фото упаковки'),
    new File(['pack'], 'pack.png', { type: 'image/png' }),
  )

  expect(await screen.findByAltText('Предпросмотр упаковки')).toHaveAttribute('src', 'blob:test')
  expect(screen.getByText('pack.png')).toBeInTheDocument()
})

test('файл препарата попадает в тело multipart-запроса', () => {
  // Проверяется отдельно от формы: jsdom-овский Blob не переживает отправку через fetch
  const image = new File(['pack'], 'pack.png', { type: 'image/png' })
  const body = productFormData(emptyProductValues(), image)

  expect(body.get('image')).toBe(image)
})

test('некорректная цена до скидки не отправляется на сервер', async () => {
  let posted = false
  server.use(
    http.post('*/api/manager/products/', () => {
      posted = true
      return HttpResponse.json(makeProduct(), { status: 201 })
    }),
  )

  renderRoute(<ManagerProductsPage />)
  await screen.findByText('Парацетамол')
  await userEvent.click(screen.getByRole('button', { name: 'Добавить препарат' }))

  await fillMainFields({ name: 'Кагоцел', sku: 'APT-027', slug: 'apt-027', price: '410.00' })
  await userEvent.type(screen.getByLabelText('Цена до скидки, ₽'), '300.00')
  await userEvent.click(screen.getByRole('button', { name: 'Создать препарат' }))

  expect(await screen.findByText('Цена до скидки должна быть больше текущей')).toBeInTheDocument()
  expect(posted).toBe(false)
})
