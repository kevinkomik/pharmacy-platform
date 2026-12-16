// Строгая проверка вёрстки на 360 px: обрезанный текст, мелкие цели нажатия,
// битые картинки, число колонок сетки. Плюс проверка страниц рабочего места.
import { chromium } from '@playwright/test'

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5174'

async function audit(page) {
  return page.evaluate(() => {
    const result = { clipped: [], small: [], brokenImages: [], gridColumns: null }

    for (const el of document.querySelectorAll('body *')) {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden') continue

      const textish = el.children.length === 0 && (el.textContent ?? '').trim().length > 0
      if (
        textish &&
        el.scrollWidth > el.clientWidth + 2 &&
        style.overflowX === 'visible' &&
        style.whiteSpace !== 'nowrap' &&
        style.textOverflow !== 'ellipsis'
      ) {
        result.clipped.push(`${el.tagName.toLowerCase()}: «${(el.textContent ?? '').trim().slice(0, 30)}»`)
      }

      // Цели нажатия: ссылки и кнопки ниже 32 px неудобны на телефоне.
      // Ссылка внутри предложения («Корзина пуста. В каталог») — исключение:
      // растянуть её нельзя, не разорвав строку текста.
      const inline = el.tagName === 'A' && el.parentElement?.tagName === 'P'
      if (['BUTTON', 'A', 'SELECT'].includes(el.tagName) && rect.height > 0 && rect.height < 32 && !inline) {
        const name = (el.textContent ?? '').trim().slice(0, 20) || el.tagName
        result.small.push(`${el.tagName.toLowerCase()} «${name}» ${Math.round(rect.height)}px`)
      }

      if (style.display === 'grid') {
        const cols = style.gridTemplateColumns.split(' ').filter((v) => v !== '0px').length
        if (el.querySelectorAll('a[href*="/products/"], article').length > 1) {
          result.gridColumns = Math.max(result.gridColumns ?? 0, cols)
        }
      }
    }

    for (const img of document.images) {
      if (!img.complete || img.naturalWidth === 0) {
        result.brokenImages.push(img.getAttribute('src') ?? '(без src)')
      }
    }

    return {
      clipped: [...new Set(result.clipped)].slice(0, 6),
      small: [...new Set(result.small)].slice(0, 6),
      brokenImages: [...new Set(result.brokenImages)].slice(0, 4),
      gridColumns: result.gridColumns,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })
}

function report(label, r, extra = '') {
  const issues = []
  if (r.overflow) issues.push('горизонтальное переполнение')
  if (r.clipped.length) issues.push(`обрезан текст: ${r.clipped.join('; ')}`)
  if (r.small.length) issues.push(`мелкие цели: ${r.small.join('; ')}`)
  if (r.brokenImages.length) issues.push(`битые картинки: ${r.brokenImages.join('; ')}`)
  if (r.gridColumns !== null && r.gridColumns > 1) issues.push(`сетка в ${r.gridColumns} колонки`)
  console.log(`${label}: ${issues.length ? 'ПРОБЛЕМЫ — ' + issues.join(' | ') : 'ок'}${extra}`)
  return issues.length
}

const browser = await chromium.launch()
let bad = 0

// Витрина
const shop = await browser.newContext({ viewport: { width: 360, height: 780 } })
const page = await shop.newPage()
for (const [label, path] of [
  ['каталог', '/'],
  ['карточка', '/products/apt-001/'],
  ['корзина', '/cart'],
  ['вход', '/login'],
  ['регистрация', '/register'],
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  bad += report(label, await audit(page))
}

// Покупатель
await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
await page.getByLabel('Имя пользователя').fill('buyer')
await page.getByLabel('Пароль').fill('buyer12345')
await page.getByRole('button', { name: 'Войти' }).click()
await page.waitForTimeout(2500)
for (const [label, path] of [
  ['мои заказы', '/orders'],
  ['оформление', '/checkout'],
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  bad += report(label, await audit(page), ` (URL: ${new URL(page.url()).pathname})`)
}

// Персонал
const staffCtx = await browser.newContext({ viewport: { width: 360, height: 780 } })
const sp = await staffCtx.newPage()
await sp.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
await sp.getByLabel('Имя пользователя').fill('staff')
await sp.getByLabel('Пароль').fill('staff12345')
await sp.getByRole('button', { name: 'Войти' }).click()
await sp.waitForTimeout(2500)

for (const [label, path] of [
  ['заказы персонала', '/manager/orders'],
  ['каталог персонала', '/manager/products'],
  ['отчёты', '/manager/reports'],
]) {
  await sp.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' })
  await sp.waitForTimeout(5000)
  const pathName = new URL(sp.url()).pathname
  const charts = await sp.evaluate(() => ({
    svg: document.querySelectorAll('.recharts-surface').length,
    rows: document.querySelectorAll('table tbody tr').length,
  }))
  bad += report(
    label,
    await audit(sp),
    ` (URL: ${pathName}, графиков ${charts.svg}, строк ${charts.rows})`,
  )
}

await browser.close()
console.log(bad === 0 ? '\nИТОГ: замечаний нет' : `\nИТОГ: замечаний — ${bad}`)
