import { Link } from 'react-router'
import { PRESCRIPTION_MAX_PACKS, packLimit } from './guestCart'
import { useCart } from './useCart'
import { formatPrice } from '../lib/format'
import { prefetchCheckoutPage } from '../lib/prefetch'

export default function CartPage() {
  const cart = useCart()

  if (cart.items.length === 0) {
    return (
      <section className="details narrow">
        <h1>Корзина</h1>
        <p className="muted">
          Корзина пуста. <Link to="/">В каталог</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="details narrow">
      <h1>Корзина</h1>
      <table className="table">
        <tbody>
          {cart.items.map((item) => {
            // Рецептурные препараты ограничены двумя упаковками — и в интерфейсе тоже
            const limit = packLimit(item)
            return (
              <tr key={item.product_id}>
                <td>
                  <Link to={`/products/${item.slug}`}>{item.name}</Link>
                  {item.prescription && <div className="badge warning">По рецепту</div>}
                </td>
                <td className="qty">
                  <button
                    type="button"
                    aria-label={`Убрать одну упаковку: ${item.name}`}
                    onClick={() => cart.setQuantity(item.product_id, item.quantity - 1)}
                  >
                    −
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Добавить одну упаковку: ${item.name}`}
                    disabled={item.quantity >= limit}
                    onClick={() => cart.setQuantity(item.product_id, item.quantity + 1)}
                  >
                    +
                  </button>
                </td>
                <td>{formatPrice(item.total)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {cart.items.some((item) => item.prescription) && (
        <p className="notice">
          В корзине есть рецептурный препарат: не больше {PRESCRIPTION_MAX_PACKS} упаковок в одни
          руки, при оформлении понадобится номер рецепта.
        </p>
      )}
      {cart.error && (
        <p className="error" role="alert">
          {cart.error.message}
        </p>
      )}
      <p className="price">Итого: {formatPrice(cart.total)}</p>
      {cart.isGuest && (
        <p className="muted">
          Цены предварительные: после входа корзина перейдёт на сервер, и он пересчитает сумму.
        </p>
      )}
      <Link
        className="button"
        to="/checkout"
        onMouseEnter={prefetchCheckoutPage}
        onFocus={prefetchCheckoutPage}
      >
        Оформить заказ
      </Link>
    </section>
  )
}
