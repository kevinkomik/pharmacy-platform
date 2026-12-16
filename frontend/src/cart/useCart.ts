import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, toApiError, type CartItem } from '../api/client'
import { meQuery } from '../auth/session'
import { guestCart, useGuestCart, type AddableItem } from './guestCart'
import { useSetQuantity } from './useSetQuantity'

export const cartQuery = () =>
  queryOptions({
    queryKey: ['cart'],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/cart/')
      if (error) throw toApiError(response, error)
      return data
    },
  })

export type CartState = {
  items: CartItem[]
  count: number
  total: string
  /** В корзине есть рецептурный препарат: понадобится номер рецепта. */
  hasPrescription: boolean
  isGuest: boolean
  add: (item: AddableItem, quantity?: number) => void
  setQuantity: (productId: number, quantity: number) => void
  error: Error | null
}

/** Одинаковый интерфейс для гостевой корзины (localStorage) и серверной. */
export function useCart(): CartState {
  const queryClient = useQueryClient()
  const { data: me } = useQuery(meQuery())
  const isGuest = !me
  const guestItems = useGuestCart()
  const server = useQuery({ ...cartQuery(), enabled: !isGuest })

  const addMutation = useMutation({
    mutationFn: async ({ item, quantity }: { item: AddableItem; quantity: number }) => {
      const { data, error, response } = await api.POST('/api/cart/items/', {
        body: { product: item.productId, quantity },
      })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: (cart) => queryClient.setQueryData(cartQuery().queryKey, cart),
  })

  const quantityMutation = useSetQuantity()

  if (isGuest) {
    return {
      items: guestItems,
      count: guestItems.reduce((sum, item) => sum + item.quantity, 0),
      total: guestItems.reduce((sum, item) => sum + Number(item.total), 0).toFixed(2),
      hasPrescription: guestItems.some((item) => item.prescription),
      isGuest,
      add: (item, quantity = 1) => guestCart.add(item, quantity),
      setQuantity: (productId, quantity) => guestCart.setQuantity(productId, quantity),
      error: null,
    }
  }

  return {
    items: server.data?.items ?? [],
    count: server.data?.count ?? 0,
    total: server.data?.total ?? '0',
    hasPrescription: server.data?.has_prescription ?? false,
    isGuest,
    add: (item, quantity = 1) => addMutation.mutate({ item, quantity }),
    setQuantity: (productId, quantity) => quantityMutation.mutate({ productId, quantity }),
    error: addMutation.error ?? quantityMutation.error,
  }
}
