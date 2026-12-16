import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ordersQuery } from '../api/orders'
import Pagination from '../components/Pagination'
import { formatDate, formatPrice } from '../lib/format'

export default function OrdersPage() {
  const [searchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  // keepPreviousData внутри запроса: старая страница остаётся на экране, пока грузится новая
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    ordersQuery({ page }),
  )

  if (isPending) return <p className="muted">Загрузка…</p>

  if (isError) {
    return (
      <div className="load-error" role="alert">
        <p>Не удалось загрузить заказы: {error.message}</p>
        <button type="button" onClick={() => void refetch()}>
          Повторить
        </button>
      </div>
    )
  }

  return (
    <section className="details">
      <h1>Мои заказы</h1>
      {data.results.length === 0 ? (
        <p className="muted">
          Заказов пока нет. <Link to="/">В каталог</Link>
        </p>
      ) : (
        <>
          <table className={isPlaceholderData ? 'table stale' : 'table'}>
            <thead>
              <tr>
                <th>Номер</th>
                <th>Оформлен</th>
                <th>Статус</th>
                <th>Получение</th>
                <th>Итого</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/orders/${order.id}`}>Заказ №{order.id}</Link>
                  </td>
                  <td>{formatDate(order.created_at)}</td>
                  <td>{order.status_display}</td>
                  <td>{order.delivery_display}</td>
                  <td>{formatPrice(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination count={data.count} basePath="/orders" />
        </>
      )}
    </section>
  )
}
