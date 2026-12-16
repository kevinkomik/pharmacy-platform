import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { api, toApiError } from '../api/client'
import { meQuery } from '../auth/session'
import { cartQuery, useCart } from '../cart/useCart'
import { formatPrice } from '../lib/format'
import { applyServerErrors } from '../lib/serverErrors'
import { buildCheckoutSchema, checkoutFields, type CheckoutForm } from './checkoutSchema'

export default function CheckoutPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const cart = useCart()
  const { data: me } = useQuery(meQuery())

  // Схема зависит от корзины: с рецептурным препаратом номер рецепта обязателен
  const resolver = useMemo(
    () => zodResolver(buildCheckoutSchema(cart.hasPrescription)),
    [cart.hasPrescription],
  )

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver,
    defaultValues: {
      customer_name: me?.first_name ?? '',
      phone: '',
      email: me?.email ?? '',
      delivery: 'pickup',
      address: '',
      prescription_number: '',
      comment: '',
    },
  })
  const delivery = useWatch({ control, name: 'delivery' })

  const submit = useMutation({
    mutationFn: async (values: CheckoutForm) => {
      const { data, error, response } = await api.POST('/api/orders/', { body: values })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: (order) => {
      queryClient.setQueryData(cartQuery().queryKey, {
        items: [],
        count: 0,
        total: '0.00',
        has_prescription: false,
      })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      navigate(`/orders/${order.id}`, { replace: true, state: { justPlaced: true } })
    },
    onError: (error) => applyServerErrors(error, setError, checkoutFields),
  })

  if (cart.items.length === 0) {
    return (
      <section className="details narrow">
        <h1>Оформление заказа</h1>
        <p className="muted">
          Корзина пуста. <Link to="/">В каталог</Link>
        </p>
      </section>
    )
  }

  return (
    <form
      className="details narrow form"
      onSubmit={handleSubmit((values) => submit.mutate(values))}
      noValidate
    >
      <h1>Оформление заказа</h1>
      <p>
        Препаратов: {cart.count} на {formatPrice(cart.total)}. Курьером — 300 ₽, от 1 500 ₽
        бесплатно.
      </p>

      <label>
        Получатель
        <input autoComplete="name" {...register('customer_name')} />
      </label>
      {errors.customer_name && <p className="error">{errors.customer_name.message}</p>}

      <label>
        Телефон
        <input type="tel" autoComplete="tel" placeholder="+7 913 123-45-67" {...register('phone')} />
      </label>
      {errors.phone && <p className="error">{errors.phone.message}</p>}

      <label>
        Электронная почта
        <input type="email" autoComplete="email" {...register('email')} />
      </label>
      {errors.email && <p className="error">{errors.email.message}</p>}

      <fieldset>
        <legend>Способ получения</legend>
        <label className="inline">
          <input type="radio" value="pickup" {...register('delivery')} /> Самовывоз из аптеки
        </label>
        <label className="inline">
          <input type="radio" value="courier" {...register('delivery')} /> Доставка курьером
        </label>
      </fieldset>

      {delivery === 'courier' && (
        <>
          <label>
            Адрес доставки
            <input autoComplete="street-address" {...register('address')} />
          </label>
          {errors.address && <p className="error">{errors.address.message}</p>}
        </>
      )}

      <label>
        Номер рецепта{cart.hasPrescription ? ' (обязательно)' : ' (если есть)'}
        <input {...register('prescription_number')} />
      </label>
      {errors.prescription_number && (
        <p className="error">{errors.prescription_number.message}</p>
      )}
      {cart.hasPrescription && (
        <p className="notice">
          В корзине есть рецептурный препарат: заказ примем только с номером рецепта.
        </p>
      )}

      <label>
        Комментарий
        <textarea rows={3} {...register('comment')} />
      </label>
      {errors.comment && <p className="error">{errors.comment.message}</p>}

      {errors.root && (
        <p className="error" role="alert">
          {errors.root.message}
        </p>
      )}

      <button type="submit" disabled={submit.isPending}>
        {submit.isPending ? 'Отправка…' : 'Подтвердить заказ'}
      </button>
    </form>
  )
}
