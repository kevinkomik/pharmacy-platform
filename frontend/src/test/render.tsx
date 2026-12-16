import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { queryClient } from '../queryClient'
import { routes } from '../router'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

/** Рендер одной страницы без маршрутизатора приложения. */
export function renderRoute(element: ReactNode, initialEntry = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            {element}
            <LocationProbe />
          </>
        ),
      },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

/**
 * Рендер всего приложения по настоящим маршрутам. Загрузчики работают с общим
 * queryClient из src/queryClient.ts, поэтому им же пользуется провайдер.
 */
export function renderApp(initialEntries: string[]) {
  queryClient.clear()
  const router = createMemoryRouter(routes, { initialEntries })
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
