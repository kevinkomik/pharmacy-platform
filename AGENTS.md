# Правила проекта для ИИ-ассистентов

Платформа «Аптека»: Django 5.1 + DRF + PostgreSQL 16 в `backend/`, фронтенд — React 19 + TypeScript в `frontend/`. Всё запускается через `docker compose up`.

## Бэкенд

- Бизнес-логика — в `services.py` или методах моделей, не во view. Операции с несколькими объектами — `transaction.atomic`, где возможна гонка — `select_for_update`.
- Бизнес-правило домена: рецептурные препараты отпускаются не больше двух упаковок в одни руки и только при указании номера рецепта. Проверяет сервер.
- API: «запрещено всё, что не разрешено» (`IsAuthenticated` по умолчанию), открытые адреса — явно `AllowAny`, рабочее место персонала — `IsStaff`.
- Любое изменение API сопровождается обновлением схемы: `manage.py spectacular --validate --fail-on-warn` без предупреждений.
- Тесты: `python manage.py test --settings=config.settings.test`.

## Фронтенд

- Пакет маршрутизации — `react-router` версии 8 (пакета `react-router-dom` больше нет), режим данных: `createBrowserRouter`, защита маршрутов в загрузчиках.
- Серверные данные — только через TanStack Query v5 (`queryOptions`, объектный синтаксис `useQuery({ queryKey, queryFn })`). Не загружать данные в `useEffect`.
- Типы API не писать руками: `npm run api:types` генерирует `src/api/schema.d.ts`, запросы — через типизированный клиент `api` из `src/api/client.ts`.
- Zod импортировать из `src/lib/zod.ts` (там `jitless`), иначе строгая CSP стенда ломает формы.
- Без `any`. Деньги приходят строками (`"199.00"`): число — только для показа, суммы считает сервер.
- Проверка перед коммитом: `npm run typecheck`, `npm run lint`, `npm test`.
