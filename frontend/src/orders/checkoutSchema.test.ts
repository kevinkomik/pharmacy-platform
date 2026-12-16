import { describe, expect, test } from 'vitest'
import { buildCheckoutSchema, checkoutSchema } from './checkoutSchema'

const valid = {
  customer_name: 'Анна Смирнова',
  phone: '8 (913) 123-45-67',
  email: 'anna@example.com',
  delivery: 'pickup' as const,
  address: '',
  prescription_number: '',
  comment: '',
}

describe('checkoutSchema', () => {
  test('самовывоз без адреса проходит', () => {
    expect(checkoutSchema.safeParse(valid).success).toBe(true)
  })

  test('курьер без адреса — ошибка у поля address', () => {
    const result = checkoutSchema.safeParse({ ...valid, delivery: 'courier' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['address'])
  })

  test('курьер с адресом проходит', () => {
    const result = checkoutSchema.safeParse({
      ...valid,
      delivery: 'courier',
      address: 'ул. Каменская, 56',
    })
    expect(result.success).toBe(true)
  })

  test.each(['+7 913 123-45-67', '9131234567', '89131234567', '8 (913) 123-45-67'])(
    'телефон %s принимается',
    (phone) => {
      expect(checkoutSchema.safeParse({ ...valid, phone }).success).toBe(true)
    },
  )

  test.each(['12345', '+1 202 555 0100', ''])('телефон %s отклоняется', (phone) => {
    expect(checkoutSchema.safeParse({ ...valid, phone }).success).toBe(false)
  })

  test('короткое имя получателя отклоняется', () => {
    const result = checkoutSchema.safeParse({ ...valid, customer_name: 'А' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['customer_name'])
  })

  test('без рецептурного препарата номер рецепта не обязателен', () => {
    expect(checkoutSchema.safeParse({ ...valid, prescription_number: '' }).success).toBe(true)
  })

  test('слишком длинный комментарий отклоняется', () => {
    const result = checkoutSchema.safeParse({ ...valid, comment: 'x'.repeat(501) })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['comment'])
  })
})

describe('buildCheckoutSchema с рецептурным препаратом', () => {
  const prescribed = buildCheckoutSchema(true)

  test('без номера рецепта заказ не проходит', () => {
    const result = prescribed.safeParse(valid)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['prescription_number'])
  })

  test('с номером рецепта проходит', () => {
    expect(prescribed.safeParse({ ...valid, prescription_number: 'РЛ-123456' }).success).toBe(true)
  })

  test('курьеру всё ещё нужен адрес', () => {
    const result = prescribed.safeParse({
      ...valid,
      delivery: 'courier',
      prescription_number: 'РЛ-123456',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['address'])
  })
})
