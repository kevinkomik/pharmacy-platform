import { beforeEach, expect, test } from 'vitest'
import { PRESCRIPTION_MAX_PACKS, guestCart, packLimit, type AddableItem } from './guestCart'

const item: AddableItem = {
  productId: 1,
  name: 'Парацетамол',
  slug: 'apt-001',
  image: null,
  stock: 5,
  price: '89.00',
  prescription: false,
}

const prescribed: AddableItem = {
  productId: 3,
  name: 'Кетопрофен',
  slug: 'apt-003',
  image: null,
  stock: 24,
  price: '310.00',
  prescription: true,
}

beforeEach(() => {
  localStorage.clear()
  guestCart.clear()
})

test('повторное добавление увеличивает количество, но не больше остатка', () => {
  guestCart.add(item, 2)
  guestCart.add(item, 10)

  const [line] = guestCart.items()
  expect(line.quantity).toBe(5)
  expect(line.total).toBe('445.00')
})

test('количество 0 убирает строку из корзины', () => {
  guestCart.add(item, 1)
  guestCart.setQuantity(item.productId, 0)

  expect(guestCart.items()).toEqual([])
})

test('разные препараты — разные строки', () => {
  guestCart.add(item, 1)
  guestCart.add(prescribed, 1)

  expect(guestCart.items().map((line) => line.product_id)).toEqual([1, 3])
})

test('рецептурный препарат за один раз берётся не больше двух упаковок', () => {
  guestCart.add(prescribed, 5)

  const [line] = guestCart.items()
  expect(line.quantity).toBe(PRESCRIPTION_MAX_PACKS)
  expect(line.total).toBe('620.00')
})

test('рецептурный препарат нельзя добрать сверх лимита по одной упаковке', () => {
  guestCart.add(prescribed, 2)
  guestCart.add(prescribed, 1)
  guestCart.setQuantity(prescribed.productId, 3)

  expect(guestCart.items()[0].quantity).toBe(PRESCRIPTION_MAX_PACKS)
})

test('packLimit ограничивает остатком и рецептом одновременно', () => {
  expect(packLimit({ stock: 10, prescription: false })).toBe(10)
  expect(packLimit({ stock: 10, prescription: true })).toBe(2)
  // остаток меньше лимита по рецепту — берём остаток
  expect(packLimit({ stock: 1, prescription: true })).toBe(1)
})

test('корзина гостя переживает перезагрузку страницы', () => {
  guestCart.add(item, 2)
  // новый читатель без кэша: данные должны подняться из localStorage
  expect(JSON.parse(localStorage.getItem('pharmacy-guest-cart') ?? '[]')).toHaveLength(1)
  expect(guestCart.items()[0].quantity).toBe(2)
})
