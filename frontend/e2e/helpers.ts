import { expect, type Page } from '@playwright/test'

/**
 * Вход через форму. `next` уходит в адрес возврата — так тест попадает
 * сразу на нужную страницу, минуя витрину.
 */
export async function loginAs(page: Page, username: string, password: string, next = '/') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByLabel('Имя пользователя').fill(username)
  await page.getByLabel('Пароль').fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible()
}

/** Демонстрационные пользователи из `manage.py seed_demo`. */
export const BUYER = { username: 'buyer', password: 'buyer12345' }
export const STAFF = { username: 'staff', password: 'staff12345' }
