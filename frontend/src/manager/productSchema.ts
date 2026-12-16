import type { Product } from '../api/client'
import { z } from '../lib/zod'

const decimalPattern = /^\d+([.,]\d{1,2})?$/

/** Приводит «199,5» к «199.5»: сервер ждёт точку. */
export function normalizeDecimal(value: string): string {
  return value.trim().replace(',', '.')
}

const schema = z
  .object({
    name: z.string().trim().min(2, 'Укажите название'),
    slug: z
      .string()
      .trim()
      .min(1, 'Укажите адрес в URL')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Строчные латинские буквы, цифры и дефис'),
    sku: z.string().trim().min(1, 'Укажите артикул'),
    category: z.string().min(1, 'Выберите категорию'),
    manufacturer: z.string().min(1, 'Выберите производителя'),
    active_substance: z.string().trim().min(1, 'Укажите действующее вещество'),
    form: z.enum(['tablets', 'capsules', 'solution', 'ointment', 'spray', 'drops']),
    dosage: z.string().trim().max(60, 'Не длиннее 60 символов'),
    description: z.string().trim().max(2000, 'Не длиннее 2000 символов'),
    price: z.string().trim().regex(decimalPattern, 'Цена числом, например 199.00'),
    old_price: z.string().trim(),
    stock: z.string().trim().regex(/^\d+$/, 'Целое число без знака'),
    prescription: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.old_price === '') return
    if (!decimalPattern.test(values.old_price)) {
      ctx.addIssue({ code: 'custom', path: ['old_price'], message: 'Цена числом, например 249.00' })
      return
    }
    // Правило сервера: цена до скидки должна быть больше текущей
    if (Number(normalizeDecimal(values.old_price)) <= Number(normalizeDecimal(values.price))) {
      ctx.addIssue({
        code: 'custom',
        path: ['old_price'],
        message: 'Цена до скидки должна быть больше текущей',
      })
    }
  })

export const productSchema = schema
export type ProductFormValues = z.infer<typeof schema>

export const productFields = [
  'name',
  'slug',
  'sku',
  'category',
  'manufacturer',
  'active_substance',
  'form',
  'dosage',
  'description',
  'price',
  'old_price',
  'stock',
  'prescription',
] as const satisfies readonly (keyof ProductFormValues)[]

export function emptyProductValues(): ProductFormValues {
  return {
    name: '',
    slug: '',
    sku: '',
    category: '',
    manufacturer: '',
    active_substance: '',
    form: 'tablets',
    dosage: '',
    description: '',
    price: '',
    old_price: '',
    stock: '0',
    prescription: false,
  }
}

export function productToFormValues(product: Product): ProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    category: String(product.category.id),
    manufacturer: String(product.manufacturer.id),
    active_substance: product.active_substance,
    form: product.form,
    dosage: product.dosage ?? '',
    description: product.description ?? '',
    price: product.price,
    old_price: product.old_price ?? '',
    stock: String(product.stock ?? 0),
    prescription: product.prescription ?? false,
  }
}

/**
 * Собирает multipart-тело. Пустые необязательные поля не отправляем:
 * иначе PATCH затрёт их пустой строкой.
 */
export function productFormData(values: ProductFormValues, image: File | null): FormData {
  const form = new FormData()
  form.set('name', values.name)
  form.set('slug', values.slug)
  form.set('sku', values.sku)
  form.set('category', values.category)
  form.set('manufacturer', values.manufacturer)
  form.set('active_substance', values.active_substance)
  form.set('form', values.form)
  form.set('price', normalizeDecimal(values.price))
  form.set('stock', values.stock)
  form.set('prescription', values.prescription ? 'true' : 'false')
  if (values.dosage) form.set('dosage', values.dosage)
  if (values.description) form.set('description', values.description)
  if (values.old_price) form.set('old_price', normalizeDecimal(values.old_price))
  if (image) form.set('image', image)
  return form
}
