import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

const INPUT_DELAY = 300

/**
 * Текстовое поле фильтра: значение живёт в состоянии компонента, а в адрес
 * попадает через задержку после последнего нажатия клавиши. Таймер стоит
 * в обработчике, а не в эффекте: эффект зависит от searchParams и зациклился бы.
 */
export function useDebouncedParam(name: string, delay = INPUT_DELAY) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [value, setValue] = useState(() => searchParams.get(name) ?? '')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function commit(next: string) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        if (next) params.set(name, next)
        else params.delete(name)
        params.delete('page')
        return params
      },
      // набор текста не засоряет историю браузера: одна запись на всё поле
      { replace: true },
    )
  }

  function handleChange(next: string) {
    setValue(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => commit(next.trim()), delay)
  }

  return [value, handleChange] as const
}
