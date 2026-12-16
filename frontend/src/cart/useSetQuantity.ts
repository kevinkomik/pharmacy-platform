import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, toApiError, type Cart } from '../api/client'
import { cartQuery } from './useCart'

/**
 * Изменение количества позиции корзины на сервере с оптимистичным обновлением.
 */
export function useSetQuantity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ productId, quantity }: { productId: number; quantity: number }) => {
      const { data, error, response } = await api.PATCH('/api/cart/items/{product_id}/', {
        params: { path: { product_id: productId } },
        body: { quantity },
      })
      if (error) throw toApiError(response, error)
      return data
    },
    onMutate: async ({ productId, quantity }) => {
      // без отмены идущий запрос корзины перезапишет оптимистичное значение старым
      await queryClient.cancelQueries({ queryKey: cartQuery().queryKey })
      const previous = queryClient.getQueryData<Cart>(cartQuery().queryKey)
      if (previous) {
        // создаём новый объект: TanStack Query сравнивает данные по ссылке
        queryClient.setQueryData<Cart>(cartQuery().queryKey, {
          ...previous,
          items: previous.items
            .map((item) => (item.product_id === productId ? { ...item, quantity } : item))
            .filter((item) => item.quantity > 0),
        })
      }
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(cartQuery().queryKey, context.previous)
    },
    // перезапрос и после ошибки: сервер мог ограничить количество остатком или рецептом
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQuery().queryKey }),
  })
}
