import { useSyncExternalStore } from 'react'
import type { CartItem, Product } from '../api/client'

// Корзина гостя живёт в localStorage. Цены здесь — снимок на момент добавления:
// после входа корзина переносится на сервер (POST /api/cart/merge/), и считает уже он
const KEY = 'pharmacy-guest-cart'

const listeners = new Set<() => void>()
let cache: CartItem[] | null = null

/** Правило домена: рецептурные препараты отпускаются не больше двух упаковок в одни руки. */
export const PRESCRIPTION_MAX_PACKS = 2

/** То, что можно положить в корзину: препарат без вариантов. */
export type AddableItem = {
  productId: number
  name: string
  slug: string
  image: string | null
  stock: number
  price: string
  prescription: boolean
}

export function productToAddable(product: Product): AddableItem {
  return {
    productId: product.id,
    name: product.name,
    slug: product.slug,
    image: product.image ?? null,
    stock: product.stock ?? 0,
    price: product.price,
    prescription: product.prescription ?? false,
  }
}

/**
 * Сколько упаковок вообще можно взять: остаток ограничивает всегда,
 * а рецепт — ещё и двумя упаковками.
 */
export function packLimit(item: Pick<AddableItem, 'stock' | 'prescription'>): number {
  return item.prescription ? Math.min(item.stock, PRESCRIPTION_MAX_PACKS) : item.stock
}

function read(): CartItem[] {
  if (cache === null) {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
      // Данные в localStorage мог оставить другой код: берём только строки корзины
      cache = Array.isArray(stored) ? stored.filter(isCartItem) : []
    } catch {
      cache = []
    }
  }
  return cache
}

function isCartItem(value: unknown): value is CartItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as CartItem).product_id === 'number' &&
    typeof (value as CartItem).quantity === 'number'
  )
}

function write(items: CartItem[]) {
  cache = items
  localStorage.setItem(KEY, JSON.stringify(items))
  listeners.forEach((listener) => listener())
}

function line(item: AddableItem, quantity: number): CartItem {
  return {
    product_id: item.productId,
    name: item.name,
    slug: item.slug,
    image: item.image,
    stock: item.stock,
    price: item.price,
    prescription: item.prescription,
    quantity,
    total: (Number(item.price) * quantity).toFixed(2),
  }
}

export const guestCart = {
  items: read,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  add(item: AddableItem, quantity = 1) {
    const items = read()
    const current = items.find((row) => row.product_id === item.productId)?.quantity ?? 0
    // Ограничение живёт здесь, а не в кнопке: количество можно набрать и по одной упаковке
    const next = Math.min(current + quantity, packLimit(item))
    if (next <= 0) return
    write([...items.filter((row) => row.product_id !== item.productId), line(item, next)])
  },
  setQuantity(productId: number, quantity: number) {
    write(
      read()
        .map((item) =>
          item.product_id === productId
            ? line(
                {
                  productId: item.product_id,
                  name: item.name,
                  slug: item.slug,
                  image: item.image,
                  stock: item.stock,
                  price: item.price,
                  prescription: item.prescription,
                },
                Math.min(quantity, packLimit(item)),
              )
            : item,
        )
        .filter((item) => item.quantity > 0),
    )
  },
  clear() {
    write([])
  },
}

export function useGuestCart(): CartItem[] {
  return useSyncExternalStore(guestCart.subscribe, guestCart.items)
}
