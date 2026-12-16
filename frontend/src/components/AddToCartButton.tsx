import type { Product } from '../api/client'
import { packLimit, productToAddable } from '../cart/guestCart'
import { useCart } from '../cart/useCart'

/**
 * Кнопка «В корзину». Количество в корзине ограничено остатком,
 * а для рецептурных препаратов — ещё и двумя упаковками.
 */
export default function AddToCartButton({ product }: { product: Product }) {
  const cart = useCart()
  const item = productToAddable(product)
  const inCart = cart.items.find((line) => line.product_id === product.id)?.quantity ?? 0
  const available = packLimit(item) - inCart

  const label =
    available <= 0
      ? inCart > 0
        ? 'Лимит достигнут'
        : 'Нет в наличии'
      : inCart > 0
        ? `В корзине: ${inCart}`
        : 'В корзину'

  return (
    <button
      type="button"
      disabled={available <= 0}
      title={
        available <= 0 && inCart > 0 && item.prescription
          ? 'По рецепту не больше двух упаковок в одни руки'
          : undefined
      }
      onClick={() => cart.add(item)}
    >
      {label}
    </button>
  )
}
