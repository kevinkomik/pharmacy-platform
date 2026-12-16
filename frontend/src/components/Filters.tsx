import { useSearchParams } from 'react-router'
import { formOptions, orderingOptions } from '../lib/catalogParams'
import { useDebouncedParam } from '../lib/useDebouncedParam'

/** Фильтры каталога. Всё, что здесь выбрано, попадает в адрес страницы. */
export default function Filters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useDebouncedParam('q')
  const [priceMin, setPriceMin] = useDebouncedParam('price_min')
  const [priceMax, setPriceMax] = useDebouncedParam('price_max')

  function update(name: string, value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(name, value)
      else next.delete(name)
      next.delete('page')
      return next
    })
  }

  function toggle(name: string, checked: boolean) {
    update(name, checked ? 'true' : '')
  }

  return (
    <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
      <label>
        Поиск
        <input
          type="search"
          placeholder="Название или вещество"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label>
        Лекарственная форма
        <select value={searchParams.get('form') ?? ''} onChange={(e) => update('form', e.target.value)}>
          <option value="">Любая</option>
          {formOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Цена от
        <input
          type="number"
          min={0}
          value={priceMin}
          onChange={(e) => setPriceMin(e.target.value)}
        />
      </label>
      <label>
        до
        <input
          type="number"
          min={0}
          value={priceMax}
          onChange={(e) => setPriceMax(e.target.value)}
        />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={searchParams.get('in_stock') === 'true'}
          onChange={(e) => toggle('in_stock', e.target.checked)}
        />
        В наличии
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={searchParams.get('on_sale') === 'true'}
          onChange={(e) => toggle('on_sale', e.target.checked)}
        />
        Со скидкой
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={searchParams.get('prescription') === 'true'}
          onChange={(e) => toggle('prescription', e.target.checked)}
        />
        Только по рецепту
      </label>
      <label>
        Сортировка
        <select
          // сервер по умолчанию сортирует по -created_at: показываем это же значение
          value={searchParams.get('ordering') ?? orderingOptions[0].value}
          onChange={(e) => update('ordering', e.target.value)}
        >
          {orderingOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </form>
  )
}
