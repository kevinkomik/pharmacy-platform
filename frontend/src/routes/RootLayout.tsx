import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { logout, meQuery } from '../auth/session'
import { useCart } from '../cart/useCart'
import CategoryNav from '../components/CategoryNav'
import { formatPrice } from '../lib/format'
import { prefetchCheckoutPage, prefetchLoginPage } from '../lib/prefetch'

/** Витрина аптеки: шапка с корзиной и входом, меню категорий, подвал с версией сборки. */
export default function RootLayout() {
  const navigation = useNavigation()
  const navigate = useNavigate()
  const { data: me } = useQuery(meQuery())
  const cart = useCart()

  return (
    <>
      <header className="header">
        <Link to="/" className="brand">
          Аптека
        </Link>
        {navigation.state === 'loading' && <span className="progress">Загрузка…</span>}
        <nav className="nav" aria-label="Основное меню">
          <NavLink
            to="/cart"
            onMouseEnter={prefetchCheckoutPage}
            onFocus={prefetchCheckoutPage}
          >
            Корзина{cart.count > 0 && `: ${cart.count} шт. на ${formatPrice(cart.total)}`}
          </NavLink>
          {me ? (
            <>
              {me.is_staff && <NavLink to="/manager/orders">Рабочее место</NavLink>}
              <NavLink to="/orders" end>
                Мои заказы
              </NavLink>
              <span className="user">{me.username}</span>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  logout()
                  navigate('/')
                }}
              >
                Выйти
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" onMouseEnter={prefetchLoginPage} onFocus={prefetchLoginPage}>
                Войти
              </NavLink>
              <NavLink to="/register">Регистрация</NavLink>
            </>
          )}
        </nav>
      </header>
      <div className="layout">
        <aside>
          <CategoryNav />
        </aside>
        <main>
          <Outlet />
        </main>
      </div>
      <footer className="footer muted">Версия {import.meta.env.VITE_APP_VERSION ?? 'dev'}</footer>
    </>
  )
}
