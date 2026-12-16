import {
  api,
  multipartBody,
  toApiError,
  type PatchedProductPayload,
  type ProductPayload,
  type ProductWrite,
} from './client'

/** Создание препарата: фото уходит в том же multipart-запросе, что и поля. */
export async function createProduct(form: FormData): Promise<ProductWrite> {
  const { data, error, response } = await api.POST(
    '/api/manager/products/',
    multipartBody<ProductPayload>(form),
  )
  if (error) throw toApiError(response, error)
  return data
}

/** Правка препарата. Адрес — по slug: так устроен lookup_field у сервера. */
export async function updateProduct(slug: string, form: FormData): Promise<ProductWrite> {
  const { data, error, response } = await api.PATCH('/api/manager/products/{slug}/', {
    params: { path: { slug } },
    ...multipartBody<PatchedProductPayload>(form),
  })
  if (error) throw toApiError(response, error)
  return data
}
