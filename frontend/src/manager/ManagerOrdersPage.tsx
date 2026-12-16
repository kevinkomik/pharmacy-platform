import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, toApiError, type Order, type OrderStatus } from '../api/client'
import { managerOrdersQuery } from '../api/orders'
import Pagination from '../components/Pagination'
import { formatDate, formatPrice } from '../lib/format'
import { isOrderStatus, orderStatuses, statusLabels, transitionLabels } from '../lib/statuses'
import ConfirmDialog from './ConfirmDialog'

function OrderRow({
  order,
  onAction,
}: {
  order: Order
  onAction: (id: number, status: OrderStatus, button: HTMLButtonElement) => void
}) {
  return (
    <tr>
      <td>
        <Link to={`/orders/${order.id}`}>№{order.id}</Link>
      </td>
      <td>{formatDate(order.created_at)}</td>
      <td>{order.customer_name}</td>
      <td>{order.delivery_display}</td>
      <td>{formatPrice(order.total)}</td>
      <td>{order.status_display}</td>
      <td className="actions">
        {/* Кнопки строятся по allowed_transitions: автомат статусов не дублируется на клиенте */}
        {order.allowed_transitions.map((status) => (
          <button
            key={status}
            type="button"
            className={status === 'cancelled' ? 'secondary' : undefined}
            onClick={(event) => onAction(order.id, status, event.currentTarget)}
          >
            {transitionLabels[status]}
          </button>
        ))}
      </td>
    </tr>
  )
}

export default function ManagerOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const statusParam = searchParams.get('status')
  const status = isOrderStatus(statusParam) ? statusParam : undefined
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    managerOrdersQuery({ status, page }),
  )

  const [pending, setPending] = useState<{ id: number; status: OrderStatus } | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const change = useMutation({
    mutationFn: async ({
      id,
      status: next,
      comment,
    }: {
      id: number
      status: OrderStatus
      comment: string
    }) => {
      const { data: order, error: failure, response } = await api.POST(
        '/api/manager/orders/{id}/status/',
        { params: { path: { id } }, body: { status: next, comment } },
      )
      if (failure) throw toApiError(response, failure)
      return order
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['manager', 'orders'] })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })

  function openAction(id: number, next: OrderStatus, button: HTMLButtonElement) {
    triggerRef.current = button
    setPending({ id, status: next })
  }

  return (
    <section className="workplace-page">
      <h1>Заказы аптеки</h1>

      <label className="filter">
        Статус{' '}
        <select
          value={status ?? ''}
          onChange={(event) => {
            const value = event.target.value
            // смена фильтра возвращает на первую страницу
            setSearchParams(value ? { status: value } : {})
          }}
        >
          <option value="">Все</option>
          {orderStatuses.map((value) => (
            <option key={value} value={value}>
              {statusLabels[value]}
            </option>
          ))}
        </select>
      </label>

      {change.error && (
        <p className="error" role="alert">
          {change.error.message}
        </p>
      )}

      {isPending ? (
        <p className="muted">Загрузка…</p>
      ) : isError ? (
        <div className="load-error" role="alert">
          <p>Не удалось загрузить заказы: {error.message}</p>
          <button type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </div>
      ) : data.results.length === 0 ? (
        <p className="muted">Заказов нет.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className={isPlaceholderData ? 'table stale' : 'table'}>
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Оформлен</th>
                  <th>Получатель</th>
                  <th>Получение</th>
                  <th>Итого</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    onAction={(id, next, button) => openAction(id, next, button)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination count={data.count} basePath="/manager/orders" />
        </>
      )}

      {pending && (
        <ConfirmDialog
          title={`${transitionLabels[pending.status]} заказ №${pending.id}`}
          confirmLabel={transitionLabels[pending.status]}
          // Отмена возвращает препараты на склад, поэтому причина обязательна
          requireComment={pending.status === 'cancelled'}
          triggerRef={triggerRef}
          onCancel={() => setPending(null)}
          onConfirm={(comment) => {
            change.mutate({ id: pending.id, status: pending.status, comment })
            setPending(null)
          }}
        />
      )}
    </section>
  )
}
