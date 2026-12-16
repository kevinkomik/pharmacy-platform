import { expect, test } from '@playwright/test'
import { BUYER, STAFF, loginAs } from './helpers.ts'

test('гость собирает корзину, входит и оформляет заказ', async ({ page }) => {
  // самый дешёвый препарат в наличии: гарантированно не рецептурный и с остатком
  await page.goto('/?in_stock=true&ordering=price')
  const card = page.locator('.card').first()
  const name = (await card.locator('h2').innerText()).trim()
  await card.getByRole('button', { name: 'В корзину' }).click()
  await expect(page.getByRole('link', { name: /Корзина: 1 шт\./ })).toBeVisible()

  await page.getByRole('link', { name: /Корзина/ }).click()
  await expect(page.getByRole('heading', { name: 'Корзина' })).toBeVisible()
  await page.getByRole('link', { name: 'Оформить заказ' }).click()

  // оформление только для вошедших: загрузчик отправляет на вход с адресом возврата
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout/)
  await page.getByLabel('Имя пользователя').fill(BUYER.username)
  await page.getByLabel('Пароль').fill(BUYER.password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/\/checkout$/)

  await page.getByLabel('Получатель').fill('Анна Смирнова')
  await page.getByLabel('Телефон').fill('+7 913 123-45-67')
  await page.getByRole('button', { name: 'Подтвердить заказ' }).click()

  await expect(page.getByText('Заказ оформлен. Спасибо!')).toBeVisible()
  await expect(page.getByRole('cell', { name, exact: false })).toBeVisible()
})

test('персонал меняет статус заказа через модальное окно', async ({ page }) => {
  await loginAs(page, STAFF.username, STAFF.password, '/manager/orders?status=new')

  const row = page.locator('.table tbody tr').first()
  await expect(row).toBeVisible()
  const number = (await row.locator('td').first().innerText()).trim()

  await row.getByRole('button', { name: 'Подтвердить' }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // фокус переходит в окно подтверждения
  await expect(dialog.getByLabel(/Комментарий/)).toBeFocused()
  await dialog.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(dialog).toBeHidden()

  await page.getByLabel('Статус').selectOption('confirmed')
  await expect(page.locator('.table tbody tr', { hasText: number })).toContainText('Подтверждён')
})

test('покупатель не попадает в раздел персонала', async ({ page }) => {
  await loginAs(page, BUYER.username, BUYER.password)

  await page.goto('/manager/orders')

  await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Заказы аптеки' })).toBeHidden()
})

test('формы не пишут ошибок в консоль: CSP без unsafe-eval, Zod в jitless-режиме', async ({
  page,
}) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))

  await loginAs(page, BUYER.username, BUYER.password)

  await page.goto('/checkout')
  await expect(page.getByRole('heading', { name: 'Оформление заказа' })).toBeVisible()

  await page.goto('/cart')
  await expect(page.getByRole('heading', { name: 'Корзина' })).toBeVisible()

  expect(problems).toEqual([])
})
