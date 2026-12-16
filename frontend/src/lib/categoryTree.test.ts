import { expect, test } from 'vitest'
import { categories } from '../test/fixtures'
import { buildCategoryTree, categoryChain } from './categoryTree'

test('дочерние категории вкладываются в родительские', () => {
  const tree = buildCategoryTree(categories)
  expect(tree.map((node) => node.slug)).toEqual(['medicines', 'vitamins'])
  expect(tree[0].children.map((node) => node.slug)).toEqual(['painkillers'])
})

test('цепочка родителей строится от корня к категории', () => {
  expect(categoryChain(categories, 'painkillers').map((node) => node.slug)).toEqual([
    'medicines',
    'painkillers',
  ])
  expect(categoryChain(categories, 'vitamins').map((node) => node.slug)).toEqual(['vitamins'])
})

test('неизвестная категория даёт пустую цепочку', () => {
  expect(categoryChain(categories, 'nope')).toEqual([])
})
