import { screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { makePrescriptionProduct, makeProduct } from '../test/fixtures'
import { renderRoute } from '../test/render'
import { guestCart, productToAddable } from './guestCart'
import CartPage from './CartPage'

beforeEach(() => {
  localStorage.clear()
  guestCart.clear()
})

test('пустая корзина предлагает вернуться в каталог', () => {
  renderRoute(<CartPage />)

  expect(screen.getByText(/Корзина пуста/)).toBeInTheDocument()
})

test('предупреждает о рецептурном препарате и держит лимит в две упаковки', async () => {
  guestCart.add(productToAddable(makePrescriptionProduct()), 2)

  renderRoute(<CartPage />)

  expect(await screen.findByText(/не больше 2 упаковок в одни руки/)).toBeInTheDocument()
  expect(screen.getByText('Кетопрофен')).toBeInTheDocument()
  expect(screen.getByText('620 ₽')).toBeInTheDocument()
  // третью упаковку кнопка добавить не даёт
  expect(screen.getByRole('button', { name: /Добавить одну упаковку/ })).toBeDisabled()
})

test('обычный препарат можно докупать в пределах остатка', () => {
  guestCart.add(productToAddable(makeProduct({ id: 5, stock: 3, prescription: false })), 1)

  renderRoute(<CartPage />)

  expect(screen.getByText('89 ₽')).toBeInTheDocument()
  expect(screen.queryByText(/не больше 2 упаковок/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Добавить одну упаковку/ })).toBeEnabled()
})
