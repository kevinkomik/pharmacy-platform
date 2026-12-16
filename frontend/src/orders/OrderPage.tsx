import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { api, toApiError } from '../api/client'
import { orderQuery } from '../api/orders'
import { formatDate, formatPrice } from '../lib/format'

export default function OrderPage() {
  const id = Number(useParams().orderId)
  const location = useLocation()
  const queryClient = useQueryClient()
  const { data: order } = useSuspenseQuery(orderQuery(id))

  const cancel = useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST('/api/orders/{id}/cancel/', {
        params: { path: { id } },
      })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(orderQuery(id).queryKey, updated)
      void queryClient.invalidateQueries({ queryKey: ['orders', 'list'] })
    },
  })

  return (
    <section className="details narrow">
      {location.state?.justPlaced && <p className="success">Заказ оформлен. Спасибо!</p>}
      <h1>Заказ №{order.id}</h1>
      <p>
        {formatDate(order.created_at)} · <b>{order.status_display}</b>
      </p>

      <table className="table">
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>
                {item.product_name}
                {item.prescription && <div className="muted small">По рецепту</div>}
              </td>
              <td>{item.quantity} шт.</td>
              <td>{formatPrice(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="props">
        <dt>Получение</dt>
        <dd>
          {order.delivery_display}
          {order.address ? `, ${order.address}` : ''}
        </dd>
        <dt>Получатель</dt>
        <dd>
          {order.customer_name}, {order.phone}
        </dd>
        {order.prescription_number && (
          <>
            <dt>Номер рецепта</dt>
            <dd>{order.prescription_number}</dd>
          </>
        )}
        {order.comment && (
          <>
            <dt>Комментарий</dt>
            <dd>{order.comment}</dd>
          </>
        )}
      </dl>

      <p>
        Препараты: {formatPrice(order.subtotal)} · доставка{' '}
        {formatPrice(order.delivery_cost)}
      </p>
      <p className="price">Итого: {formatPrice(order.total)}</p>

      {/* Кнопка появляется только когда сервер разрешает отмену покупателем */}
      {order.can_cancel && (
        <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
          Отменить заказ
        </button>
      )}
      {cancel.error && (
        <p className="error" role="alert">
          {cancel.error.message}
        </p>
      )}

      <h2>История статусов</h2>
      <ol className="history">
        {order.history.map((entry) => (
          <li key={entry.id}>
            <b>{entry.to_status_display}</b> — {formatDate(entry.created_at)}
            {entry.changed_by && `, ${entry.changed_by}`}
            {entry.comment && <div className="muted small">{entry.comment}</div>}
          </li>
        ))}
      </ol>
      <p>
        <Link to="/orders">← Все заказы</Link>
      </p>
    </section>
  )
}
