import { describe, expect, test } from 'vitest'
import { parseCatalogParams } from './catalogParams'

describe('parseCatalogParams', () => {
  test('берёт только корректные значения', () => {
    const params = new URLSearchParams(
      'q=кагоцел&category=painkillers&form=tablets&prescription=true&in_stock=true' +
        '&on_sale=true&price_min=100&price_max=900&ordering=-price&page=2',
    )
    expect(parseCatalogParams(params)).toEqual({
      q: 'кагоцел',
      category: 'painkillers',
      form: 'tablets',
      prescription: true,
      in_stock: true,
      on_sale: true,
      price_min: 100,
      price_max: 900,
      ordering: '-price',
      page: 2,
    })
  })

  test('отбрасывает неизвестную форму, сортировку и первую страницу', () => {
    expect(
      parseCatalogParams(new URLSearchParams('form=syrup&ordering=password&page=1')),
    ).toEqual({})
  })

  test('отбрасывает нечисловые и отрицательные цены', () => {
    expect(parseCatalogParams(new URLSearchParams('price_min=abc&price_max=-5'))).toEqual({})
  })

  test('флажок включается только значением true', () => {
    expect(parseCatalogParams(new URLSearchParams('in_stock=false&on_sale=1&prescription='))).toEqual(
      {},
    )
  })

  test('пустой поиск не уезжает в запрос', () => {
    expect(parseCatalogParams(new URLSearchParams('q=   '))).toEqual({})
  })
})
