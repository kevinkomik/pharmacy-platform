import type { OrderStatus } from '../api/client'

// Record<OrderStatus, string>: если в модели появится новый статус и типы перегенерируют,
// TypeScript потребует добавить для него подпись
export const statusLabels: Record<OrderStatus, string> = {
  new: 'Новый',
  confirmed: 'Подтверждён',
  assembled: 'Собран',
  delivering: 'Передан курьеру',
  done: 'Выдан',
  cancelled: 'Отменён',
}

export const transitionLabels: Record<OrderStatus, string> = {
  new: 'Вернуть в новые',
  confirmed: 'Подтвердить',
  assembled: 'Отметить собранным',
  delivering: 'Передать курьеру',
  done: 'Отметить выданным',
  cancelled: 'Отменить',
}

export const orderStatuses = Object.keys(statusLabels) as OrderStatus[]

export function isOrderStatus(value: string | null): value is OrderStatus {
  return value !== null && Object.hasOwn(statusLabels, value)
}
