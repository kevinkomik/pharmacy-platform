import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { categories } from '../test/fixtures'
import { renderRoute } from '../test/render'
import Breadcrumbs from './Breadcrumbs'

test('показывает цепочку родителей категории', async () => {
  renderRoute(<Breadcrumbs category={categories[1]} />)

  expect(await screen.findByRole('navigation', { name: 'Хлебные крошки' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Лекарства' })).toHaveAttribute(
    'href',
    '/?category=medicines',
  )
  expect(screen.getByText('Обезболивающие')).toHaveAttribute('aria-current', 'page')
})

test('у категории верхнего уровня только корень и она сама', async () => {
  renderRoute(<Breadcrumbs category={categories[2]} />)

  expect(await screen.findByRole('link', { name: 'Каталог' })).toBeInTheDocument()
  expect(screen.getByText('Витамины и БАДы')).toHaveAttribute('aria-current', 'page')
  expect(screen.queryByRole('link', { name: 'Лекарства' })).not.toBeInTheDocument()
})
