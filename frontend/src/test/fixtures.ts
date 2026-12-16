import type {
  Cart,
  CartItem,
  Category,
  Manufacturer,
  Order,
  OrderStatusLog,
  Product,
  ProductPage,
  ReportSummary,
} from '../api/client'

export const categories: Category[] = [
  { id: 1, name: 'Лекарства', slug: 'medicines', parent: null },
  { id: 2, name: 'Обезболивающие', slug: 'painkillers', parent: 'medicines' },
  { id: 3, name: 'Витамины и БАДы', slug: 'vitamins', parent: null },
]

export const manufacturers: Manufacturer[] = [
  { id: 1, name: 'Озон', country: 'Россия' },
  { id: 2, name: 'KRKA', country: 'Словения' },
]

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: 'Парацетамол',
    slug: 'apt-001',
    sku: 'APT-001',
    category: categories[1],
    manufacturer: manufacturers[0],
    active_substance: 'Парацетамол',
    form: 'tablets',
    form_display: 'Таблетки',
    dosage: '500 мг №20',
    description: 'Обезболивающее и жаропонижающее.',
    price: '89.00',
    old_price: '120.00',
    discount_percent: 26,
    stock: 140,
    in_stock: true,
    prescription: false,
    image: null,
    created_at: '2026-12-01T10:00:00+07:00',
    ...overrides,
  }
}

/** Рецептурный препарат: на нём проверяется правило двух упаковок. */
export function makePrescriptionProduct(overrides: Partial<Product> = {}): Product {
  return makeProduct({
    id: 3,
    name: 'Кетопрофен',
    slug: 'apt-003',
    sku: 'APT-003',
    active_substance: 'Кетопрофен',
    form: 'solution',
    form_display: 'Раствор для инъекций',
    dosage: '100 мг/2 мл №10',
    price: '310.00',
    old_price: null,
    discount_percent: 0,
    stock: 24,
    prescription: true,
    ...overrides,
  })
}

export function makePage(results: Product[]): ProductPage {
  return { count: results.length, next: null, previous: null, results }
}

export function makeCartItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    product_id: 1,
    name: 'Парацетамол',
    slug: 'apt-001',
    image: null,
    stock: 140,
    price: '89.00',
    prescription: false,
    quantity: 1,
    total: '89.00',
    ...overrides,
  }
}

export function makeCart(items: CartItem[] = []): Cart {
  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + Number(item.total), 0).toFixed(2),
    has_prescription: items.some((item) => item.prescription),
  }
}

export function makeStatusLog(overrides: Partial<OrderStatusLog> = {}): OrderStatusLog {
  return {
    id: 1,
    from_status: '',
    to_status: 'new',
    to_status_display: 'Новый',
    changed_by: 'buyer',
    comment: 'Заказ оформлен',
    created_at: '2026-12-10T10:00:00+07:00',
    ...overrides,
  }
}

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    status: 'new',
    status_display: 'Новый',
    customer_name: 'Анна Смирнова',
    phone: '+79131234567',
    email: 'anna@example.com',
    delivery: 'pickup',
    delivery_display: 'Самовывоз из аптеки',
    address: '',
    prescription_number: '',
    comment: '',
    subtotal: '89.00',
    delivery_cost: '0.00',
    total: '89.00',
    items: [],
    history: [makeStatusLog()],
    created_at: '2026-12-10T10:00:00+07:00',
    allowed_transitions: [],
    can_cancel: true,
    ...overrides,
  }
}

export function makeOrderPage(results: Order[]) {
  return { count: results.length, next: null, previous: null, results }
}

export function makeReportSummary(overrides: Partial<ReportSummary> = {}): ReportSummary {
  return {
    date_from: '2026-11-17',
    date_to: '2026-12-16',
    orders_total: 3,
    revenue_total: '2840.00',
    average_order: '946.67',
    revenue_by_day: [
      { date: '2026-12-01', orders: 1, revenue: '500.00' },
      { date: '2026-12-02', orders: 2, revenue: '2340.00' },
    ],
    orders_by_status: [
      { status: 'new', status_display: 'Новый', orders: 1, revenue: '500.00' },
      { status: 'done', status_display: 'Выдан', orders: 2, revenue: '2340.00' },
    ],
    // Порядок по выручке и по количеству намеренно разный: так видно сортировку
    top_products: [
      { product_id: 1, product_name: 'Парацетамол', quantity: 10, revenue: '890.00' },
      { product_id: 2, product_name: 'Ибупрофен', quantity: 4, revenue: '1540.00' },
      { product_id: 3, product_name: 'Кагоцел', quantity: 1, revenue: '410.00' },
    ],
    ...overrides,
  }
}
