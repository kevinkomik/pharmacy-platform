import type { components, paths } from '../api/schema'

export type ProductQuery = NonNullable<
  paths['/api/catalog/products/']['get']['parameters']['query']
>

export type ProductFormValue = components['schemas']['FormEnum']

/** Сортировки, которые принимает сервер: ordering_fields в catalog/api.py. */
export const orderingValues = [
  '-created_at',
  'created_at',
  'price',
  '-price',
  'name',
  '-name',
] as const

export type Ordering = (typeof orderingValues)[number]

export const orderingOptions: { value: Ordering; label: string }[] = [
  { value: '-created_at', label: 'Сначала новые' },
  { value: 'created_at', label: 'Сначала старые' },
  { value: 'price', label: 'Сначала дешёвые' },
  { value: '-price', label: 'Сначала дорогие' },
  { value: 'name', label: 'Название: А → Я' },
  { value: '-name', label: 'Название: Я → А' },
]

/** Подписи лекарственных форм совпадают с form_display у сервера. */
export const formOptions: { value: ProductFormValue; label: string }[] = [
  { value: 'tablets', label: 'Таблетки' },
  { value: 'capsules', label: 'Капсулы' },
  { value: 'solution', label: 'Раствор для инъекций' },
  { value: 'ointment', label: 'Мазь' },
  { value: 'spray', label: 'Спрей' },
  { value: 'drops', label: 'Капли' },
]

const formValues = new Set<string>(formOptions.map((option) => option.value))
const orderingSet = new Set<string>(orderingValues)

function positiveNumber(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const value = Number(raw.replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : undefined
}

/**
 * Фильтры каталога живут в адресе, поэтому разбираем их с проверкой:
 * мусор из строки запроса не должен доезжать до API и ломать выборку.
 */
export function parseCatalogParams(searchParams: URLSearchParams): ProductQuery {
  const query: ProductQuery = {}

  const q = searchParams.get('q')?.trim()
  if (q) query.q = q

  const category = searchParams.get('category')?.trim()
  if (category) query.category = category

  const form = searchParams.get('form')
  if (form && formValues.has(form)) query.form = form

  // Флажки приходят строкой: фильтр включает только «true», остальное игнорируем
  if (searchParams.get('prescription') === 'true') query.prescription = true
  if (searchParams.get('in_stock') === 'true') query.in_stock = true
  if (searchParams.get('on_sale') === 'true') query.on_sale = true

  const priceMin = positiveNumber(searchParams.get('price_min'))
  if (priceMin !== undefined) query.price_min = priceMin
  const priceMax = positiveNumber(searchParams.get('price_max'))
  if (priceMax !== undefined) query.price_max = priceMax

  const ordering = searchParams.get('ordering')
  if (ordering && orderingSet.has(ordering)) query.ordering = ordering

  const page = Number(searchParams.get('page'))
  if (Number.isInteger(page) && page > 1) query.page = page

  return query
}

export function formLabel(value: ProductFormValue): string {
  return formOptions.find((option) => option.value === value)?.label ?? value
}
