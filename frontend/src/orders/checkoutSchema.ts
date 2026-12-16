import { z } from '../lib/zod'

// Повторяет правила сервера (orders/serializers.CheckoutSerializer, services.place_order).
// Это удобство для покупателя: проверяет всё равно сервер
function isRussianPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  return (
    (digits.length === 11 && '78'.includes(digits[0])) || (digits.length === 10 && digits[0] === '9')
  )
}

const baseSchema = z.object({
  customer_name: z.string().trim().min(2, 'Укажите имя получателя'),
  phone: z.string().refine(isRussianPhone, 'Введите российский номер, например +7 913 123-45-67'),
  email: z.email('Введите адрес почты'),
  delivery: z.enum(['pickup', 'courier']),
  address: z.string().trim(),
  prescription_number: z.string().trim().max(60, 'Не длиннее 60 символов'),
  comment: z.string().max(500, 'Не длиннее 500 символов'),
})

export type CheckoutForm = z.infer<typeof baseSchema>

/**
 * Схема зависит от корзины: в заказе с рецептурным препаратом номер рецепта
 * обязателен, а адрес — только при доставке курьером.
 */
export function buildCheckoutSchema(hasPrescription: boolean) {
  return baseSchema.superRefine((values, ctx) => {
    if (values.delivery === 'courier' && values.address === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['address'],
        message: 'Для доставки курьером укажите адрес',
      })
    }
    if (hasPrescription && values.prescription_number === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['prescription_number'],
        message: 'В корзине есть рецептурный препарат — укажите номер рецепта',
      })
    }
  })
}

/** Схема без рецептурных препаратов — используется в тестах и на пустой корзине. */
export const checkoutSchema = buildCheckoutSchema(false)

// as const satisfies — список имён полей проверяется по типу формы:
// опечатка в имени не скомпилируется
export const checkoutFields = [
  'customer_name',
  'phone',
  'email',
  'delivery',
  'address',
  'prescription_number',
  'comment',
] as const satisfies readonly (keyof CheckoutForm)[]
