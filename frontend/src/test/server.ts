import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  categories,
  makeCart,
  makeOrderPage,
  makePage,
  makePrescriptionProduct,
  makeProduct,
  makeReportSummary,
  manufacturers,
} from './fixtures'

/** Гость: без токенов /api/auth/me/ отвечает 401. */
export const guestMe = () =>
  HttpResponse.json({ detail: 'Учётные данные не были предоставлены.' }, { status: 401 })

export const buyerMe = {
  id: 1,
  username: 'buyer',
  email: 'buyer@example.com',
  first_name: 'Анна',
  is_staff: false,
  role: 'Покупатель',
}

export const staffMe = {
  id: 2,
  username: 'staff',
  email: 'staff@example.com',
  first_name: 'Пётр',
  is_staff: true,
  role: 'Персонал',
}

export const handlers = [
  http.get('*/api/catalog/categories/', () => HttpResponse.json(categories)),
  http.get('*/api/catalog/manufacturers/', () => HttpResponse.json(manufacturers)),
  http.get('*/api/catalog/products/', () =>
    HttpResponse.json(makePage([makeProduct(), makePrescriptionProduct()])),
  ),
  http.get('*/api/auth/me/', guestMe),
  http.get('*/api/cart/', () => HttpResponse.json(makeCart())),
  http.get('*/api/orders/', () => HttpResponse.json(makeOrderPage([]))),
  http.get('*/api/manager/orders/', () => HttpResponse.json(makeOrderPage([]))),
  http.get('*/api/manager/products/', () =>
    HttpResponse.json(makePage([makeProduct(), makePrescriptionProduct()])),
  ),
  http.get('*/api/manager/reports/summary/', () => HttpResponse.json(makeReportSummary())),
]

export const server = setupServer(...handlers)
