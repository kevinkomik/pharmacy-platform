import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { server } from './server'

// jsdom не считает вёрстку: все размеры нулевые, и Recharts отказывается рисовать график.
// Подставляем размеры контейнера — так же, как это сделал бы настоящий браузер.
Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 600 })
Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get: () => 280 })

// jsdom не умеет ResizeObserver: заглушка сразу сообщает размер, как настоящий наблюдатель
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverMock {
    callback: ResizeObserverCallback

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
    }

    observe(target: Element) {
      this.callback(
        [{ target, contentRect: target.getBoundingClientRect() } as unknown as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      )
    }

    unobserve() {}
    disconnect() {}
  }

  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver
}

// object URL для предпросмотра фото: jsdom его не умеет и падает на вызове
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => {}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => localStorage.clear())
afterEach(() => {
  server.resetHandlers()
  cleanup()
})
afterAll(() => server.close())
