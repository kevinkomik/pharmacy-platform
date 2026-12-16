import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { ApiError } from '../api/client'

/** Общая заглушка для ошибок загрузчиков и рендера. */
export default function RouteError() {
  const error = useRouteError()

  let title = 'Что-то пошло не так'
  let message = 'Попробуйте обновить страницу.'

  if (error instanceof ApiError && error.status === 404) {
    title = 'Не найдено'
    message = 'Такого препарата нет или он снят с продажи.'
  } else if (error instanceof ApiError) {
    message = error.message
  } else if (isRouteErrorResponse(error) && error.status === 403) {
    // Загрузчик requireStaff отдаёт 403 покупателю: раздел только для персонала
    title = 'Нет доступа'
    message = `${String(error.data)} Вернитесь в каталог.`
  } else if (isRouteErrorResponse(error) && error.status === 404) {
    title = 'Не найдено'
    message = 'Страница или заказ не найдены.'
  } else if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`
  }

  return (
    <section className="details" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      <Link to="/">← В каталог</Link>
    </section>
  )
}
