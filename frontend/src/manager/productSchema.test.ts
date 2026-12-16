import { describe, expect, test } from 'vitest'
import { emptyProductValues, productFormData, productSchema, productToFormValues } from './productSchema'
import { makePrescriptionProduct, makeProduct } from '../test/fixtures'

const valid = {
  name: 'Кагоцел',
  slug: 'apt-027',
  sku: 'APT-027',
  category: '1',
  manufacturer: '2',
  active_substance: 'Кагоцел',
  form: 'tablets' as const,
  dosage: '12 мг №10',
  description: 'Противовирусное.',
  price: '410.00',
  old_price: '480.00',
  stock: '58',
  prescription: false,
}

describe('productSchema', () => {
  test('корректные данные проходят', () => {
    expect(productSchema.safeParse(valid).success).toBe(true)
  })

  test('цена до скидки должна быть больше текущей', () => {
    const result = productSchema.safeParse({ ...valid, old_price: '400.00' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['old_price'])
  })

  test('пустая цена до скидки допустима', () => {
    expect(productSchema.safeParse({ ...valid, old_price: '' }).success).toBe(true)
  })

  test('адрес в URL только из строчных латинских букв, цифр и дефиса', () => {
    expect(productSchema.safeParse({ ...valid, slug: 'APT 027' }).success).toBe(false)
    expect(productSchema.safeParse({ ...valid, slug: 'apt-027' }).success).toBe(true)
  })

  test('без категории и производителя форма не проходит', () => {
    const result = productSchema.safeParse({ ...valid, category: '', manufacturer: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      'category',
      'manufacturer',
    ])
  })
})

describe('productFormData', () => {
  test('переводит запятую в точку и заполняет флаги', () => {
    const form = productFormData({ ...valid, price: '410,50', old_price: '480,00' }, null)

    expect(form.get('price')).toBe('410.50')
    expect(form.get('old_price')).toBe('480.00')
    expect(form.get('prescription')).toBe('false')
    expect(form.get('image')).toBeNull()
  })

  test('пустые необязательные поля не отправляются', () => {
    const form = productFormData({ ...valid, dosage: '', description: '', old_price: '' }, null)

    expect(form.has('dosage')).toBe(false)
    expect(form.has('description')).toBe(false)
    expect(form.has('old_price')).toBe(false)
  })

  test('файл попадает в тело запроса', () => {
    const image = new File(['x'], 'pack.png', { type: 'image/png' })
    const form = productFormData(valid, image)

    expect(form.get('image')).toBe(image)
  })
})

describe('преобразование препарата в значения формы', () => {
  test('рецептурный препарат подставляется вместе с категорией и производителем', () => {
    const values = productToFormValues(makePrescriptionProduct())

    expect(values.prescription).toBe(true)
    // категория и производитель в форме — это идентификаторы, а не объекты
    expect(values.category).toBe('2')
    expect(values.manufacturer).toBe('1')
    expect(values.price).toBe('310.00')
    expect(values.old_price).toBe('')
    expect(values.stock).toBe('24')
  })

  test('пустая форма начинается с таблеток и нулевого остатка', () => {
    expect(emptyProductValues().form).toBe('tablets')
    expect(emptyProductValues().stock).toBe('0')
    expect(productToFormValues(makeProduct()).slug).toBe('apt-001')
  })
})
