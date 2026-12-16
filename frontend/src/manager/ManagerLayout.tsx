import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { logout, meQuery } from '../auth/session'

/**
 * Рабочее место персонала — второй каркас приложения со своим меню.
 * Защита стоит в загрузчике маршрута, поэтому покупатель сюда не доедет.
 */
export default function ManagerLayout() {
  const navigation = useNavigation()
  const navigate = useNavigate()
  const { data: me } = useQuery(meQuery())

  return (
    <>
      <header className="header manager">
        <Link to="/manager/orders" className="brand">
          Аптека · рабочее место
        </Link>
        {navigation.state === 'loading' && <span className="progress">Загрузка…</span>}
        <nav className="nav" aria-label="Меню рабочего места">
          <NavLink to="/manager/orders">Заказы</NavLink>
          <NavLink to="/manager/products">Каталог</NavLink>
          <NavLink to="/manager/reports">Отчёты</NavLink>
          {me && <span className="user">{me.username}</span>}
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
          {/* Ссылка обратно на витрину: персонал видит её как обычный покупатель */}
          <Link to="/" className="button secondary">
            В витрину
          </Link>
        </nav>
      </header>
      <main className="workplace">
        <Outlet />
      </main>
      <footer className="footer muted">Версия {import.meta.env.VITE_APP_VERSION ?? 'dev'}</footer>
    </>
  )
}
