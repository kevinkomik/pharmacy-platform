import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { ProductQuery } from '../lib/catalogParams'
import { api, toApiError } from './client'
import type { paths } from './schema'

export const categoriesQuery = () =>
  queryOptions({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/categories/')
      if (error) throw toApiError(response, error)
      return data
    },
    staleTime: 10 * 60 * 1000,
  })

export const manufacturersQuery = () =>
  queryOptions({
    queryKey: ['manufacturers'],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/manufacturers/')
      if (error) throw toApiError(response, error)
      return data
    },
    staleTime: 10 * 60 * 1000,
  })

export const productsQuery = (query: ProductQuery) =>
  queryOptions({
    queryKey: ['products', 'list', query],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/catalog/products/', {
        params: { query },
        signal,
      })
      if (error) throw toApiError(response, error)
      return data
    },
    placeholderData: keepPreviousData,
  })

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ['products', 'detail', slug],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/catalog/products/{slug}/', {
        params: { path: { slug } },
        signal,
      })
      if (error) throw toApiError(response, error)
      return data
    },
  })

export type ManagerProductsQuery = NonNullable<
  paths['/api/manager/products/']['get']['parameters']['query']
>

/** Каталог рабочего места: сервер отдаёт и снятые с продажи препараты. */
export const managerProductsQuery = (query: ManagerProductsQuery) =>
  queryOptions({
    queryKey: ['manager', 'products', 'list', query],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/manager/products/', {
        params: { query },
        signal,
      })
      if (error) throw toApiError(response, error)
      return data
    },
    placeholderData: keepPreviousData,
  })
