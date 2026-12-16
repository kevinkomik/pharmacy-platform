import { http, HttpResponse } from 'msw'
import { beforeEach, expect, test } from 'vitest'
import { guestCart } from '../cart/guestCart'
import { queryClient } from '../queryClient'
import { makeProduct } from '../test/fixtures'
import { buyerMe, server } from '../test/server'
import { login, logout, meQuery, requireStaff, requireUser } from './session'
import { tokens } from './tokens'

beforeEach(() => {
  localStorage.clear()
  guestCart.clear()
  queryClient.clear()
})

test('requireUser отправляет гостя на вход с адресом возврата', async () => {
  const error = await requireUser(new Request('http://localhost/checkout?step=1')).catch((e) => e)
  expect(error).toBeInstanceOf(Response)
  expect(error.headers.get('Location')).toBe('/login?next=%2Fcheckout%3Fstep%3D1')
})

test('requireStaff не пускает покупателя в рабочее место', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(http.get('*/api/auth/me/', () => HttpResponse.json(buyerMe)))

  const error = await requireStaff(new Request('http://localhost/manager/orders')).catch((e) => e)

  // data(...) из react-router: загрузчик отдаёт 403, его показывает RouteError
  expect(error).not.toBeInstanceOf(Response)
  const serialized = JSON.stringify(error)
  expect(serialized).toContain('"status":403')
  expect(serialized).toContain('сотрудникам аптеки')
})

test('requireStaff пропускает сотрудника аптеки', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  server.use(
    http.get('*/api/auth/me/', () =>
      HttpResponse.json({ ...buyerMe, username: 'staff', is_staff: true, role: 'Персонал' }),
    ),
  )

  const me = await requireStaff(new Request('http://localhost/manager/orders'))
  expect(me.is_staff).toBe(true)
})

test('при входе гостевая корзина переносится на сервер', async () => {
  let merged: unknown = null
  server.use(
    http.post('*/api/auth/token/', () => HttpResponse.json({ access: 'a', refresh: 'r' })),
    http.post('*/api/cart/merge/', async ({ request }) => {
      merged = await request.json()
      return HttpResponse.json({ items: [], count: 0, total: '0.00', has_prescription: false })
    }),
    http.get('*/api/auth/me/', () => HttpResponse.json(buyerMe)),
  )
  const product = makeProduct({ id: 7 })
  guestCart.add({
    productId: product.id,
    name: product.name,
    slug: product.slug,
    image: null,
    stock: 5,
    price: product.price,
    prescription: false,
  })
  guestCart.add({
    productId: product.id,
    name: product.name,
    slug: product.slug,
    image: null,
    stock: 5,
    price: product.price,
    prescription: false,
  })

  await login('buyer', 'secret')

  expect(merged).toEqual({ items: [{ product: 7, quantity: 2 }] })
  expect(guestCart.items()).toEqual([])
})

test('неверный пароль — понятное сообщение', async () => {
  server.use(
    http.post('*/api/auth/token/', () =>
      HttpResponse.json(
        { detail: 'No active account found with the given credentials' },
        { status: 401 },
      ),
    ),
  )
  await expect(login('buyer', 'wrong')).rejects.toThrow('Неверное имя пользователя или пароль')
})

test('выход забывает пользователя и его кэш', async () => {
  tokens.save({ access: 'a', refresh: 'r' })
  queryClient.setQueryData(meQuery().queryKey, buyerMe)

  logout()

  expect(tokens.access()).toBeNull()
  expect(queryClient.getQueryData(meQuery().queryKey)).toBeNull()
})
