# Аптека — платформа на React + Django

Платформа из двух частей: витрина для покупателя и рабочее место персонала. Бэкенд — Django + DRF в `backend/`, фронтенд — React + TypeScript в `frontend/`. Персонал работает не в admin panel, а в React-приложении; все правила проверяет сервер.

```
┌────────────────── React SPA (frontend/) ──────────────────┐
│  Витрина покупателя          │  Рабочее место персонала    │
│  каталог, карточка, корзина  │  заказы и смена статусов,   │
│  оформление, личный кабинет  │  каталог с фото, отчёты     │
└──────────────────────────────┬────────────────────────────┘
                               │ REST API, JSON, JWT
┌──────────────────────────────┴────────────────────────────┐
│  Django + DRF (backend/): сериализаторы, ViewSet'ы, права │
│  по ролям, сервисный слой, правило домена                 │
└───────────────────────────────────────────────────────────┘
```

## Предметная область и бизнес-правило

Аптека торгует препаратами. У препарата есть лекарственная форма, производитель, действующее вещество и признак **«отпускается по рецепту»**.

**Правило домена (проверяет сервер):**

1. Рецептурных препаратов — не больше **двух упаковок** в одни руки. Ограничение работает уже в корзине.
2. Заказ, в котором есть рецептурный препарат, нельзя оформить без **номера рецепта**.
3. Препарат нельзя продать больше, чем есть на складе; остатки списываются в одной транзакции с блокировкой строк.

Интерфейс подсказывает и не даёт ошибиться, но защитой не является: те же проверки стоят в `orders/services.py`, поэтому прямой запрос к API мимо React получает 400.

## Запуск

```
cp .env.example .env          # заполнить SECRET_KEY и пароли
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py seed_demo --images
```

- Витрина: http://localhost:5173/
- Swagger UI: http://127.0.0.1:8000/api/docs/ · схема: http://127.0.0.1:8000/api/schema/
- Admin: http://127.0.0.1:8000/admin/
- Почта (Mailpit): http://localhost:8025

Прод-подобный стенд (nginx с собранным React, HTTPS):

```
cp .env.prod.example .env.prod
mkdir -p nginx/certs
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout nginx/certs/localhost.key -out nginx/certs/localhost.crt \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.prod exec web python manage.py seed_demo --images
```

Стенд: https://localhost/ · проверка живости: https://localhost/healthz/

## Демонстрационные пользователи

| Роль | Логин | Пароль | Что может |
|---|---|---|---|
| Покупатель | `buyer` | `buyer12345` | каталог, корзина, оформление заказа, личный кабинет, отмена своего нового заказа |
| Персонал аптеки | `staff` | `staff12345` | заказы всех покупателей и смена статусов, каталог с загрузкой фото, отчёты |

Роль определяется группой «Персонал аптеки»; её создаёт `seed_demo`. Регистрация на витрине создаёт покупателя.

`seed_demo` идемпотентна: повторный запуск пишет «новых 0». Она создаёт 10 категорий, 6 производителей, 26 препаратов (у части — скидка, у части — «по рецепту») и двух демо-пользователей. Ключ `--images` рисует картинки упаковок через Pillow.

## Контракт API

Все адреса, кроме отмеченных «открытый», требуют заголовок `Authorization: Bearer <access>`. Access живёт 15 минут, refresh — 7 дней; обновление выполняет клиент фронтенда одним запросом на всё приложение.

### Аутентификация

| Метод и адрес | Доступ | Что делает |
|---|---|---|
| `POST /api/auth/register/` | открытый | регистрация покупателя: `username`, `email`, `first_name`, `password` (проверяется `validate_password`) |
| `POST /api/auth/token/` | открытый | пара токенов по `username` и `password` |
| `POST /api/auth/token/refresh/` | открытый | новый access по refresh |
| `GET /api/auth/me/` | вход | кто вошёл: `id`, `username`, `email`, `first_name`, `is_staff`, `role` |

### Каталог

| Метод и адрес | Доступ | Что делает |
|---|---|---|
| `GET /api/catalog/categories/` | открытый | разделы плоским списком (`id`, `name`, `slug`, `parent`) — дерево собирает фронтенд |
| `GET /api/catalog/manufacturers/` | открытый | производители |
| `GET /api/catalog/products/` | открытый | постранично (`count`, `next`, `previous`, `results`) |
| `GET /api/catalog/products/{slug}/` | открытый | карточка препарата |

Параметры списка: `q` — поиск без учёта регистра по названию, действующему веществу и описанию; `category` — slug раздела; `form` — лекарственная форма (`tablets`, `capsules`, `solution`, `ointment`, `spray`, `drops`); `prescription` — `true`/`false`; `price_min`, `price_max`; `in_stock`; `on_sale`; `ordering` — `price`, `-price`, `name`, `-name`, `created_at`, `-created_at`; `page`.

### Корзина (вход)

| Метод и адрес | Что делает |
|---|---|
| `GET /api/cart/` | корзина: `items`, `count`, `total`, `has_prescription` |
| `POST /api/cart/items/` | добавить: `{product, quantity}`; количество ограничивается остатком и правилом о двух упаковках |
| `PATCH /api/cart/items/{product_id}/` | изменить количество (`quantity: 0` убирает позицию) |
| `DELETE /api/cart/items/{product_id}/` | убрать позицию |
| `POST /api/cart/merge/` | перенести корзину гостя из браузера: `{items: [{product, quantity}]}` |

### Заказы покупателя (вход)

| Метод и адрес | Что делает |
|---|---|
| `GET /api/orders/` | только свои заказы, постранично, фильтр `status` |
| `POST /api/orders/` | оформить: `customer_name`, `phone`, `email`, `delivery` (`pickup`/`courier`), `address`, `prescription_number`, `comment` |
| `GET /api/orders/{id}/` | свой заказ; чужой отдаёт 404 |
| `POST /api/orders/{id}/cancel/` | отменить свой новый или подтверждённый заказ |

В ответе заказа есть `allowed_transitions` (какие переходы разрешены текущему пользователю) и `can_cancel`.

### Рабочее место персонала (роль «Персонал аптеки»)

| Метод и адрес | Что делает |
|---|---|
| `GET /api/manager/orders/` | все заказы, фильтр `status`, постранично |
| `GET /api/manager/orders/{id}/` | заказ любого покупателя |
| `POST /api/manager/orders/{id}/status/` | сменить статус: `{status, comment}`; недопустимый переход — 400, отмена без комментария — 400 |
| `GET /api/manager/products/` | каталог персонала: фильтры `is_active`, `prescription`, `form`, `category`, поиск `search`, сортировка `ordering` |
| `POST /api/manager/products/` | создать препарат; фото — **multipart** (поле `image`), `Content-Type` не задаётся |
| `PATCH /api/manager/products/{slug}/` | изменить препарат, в том числе заменить фото |
| `POST /api/manager/products/{slug}/stock/` | пополнить остаток: `{stock}` |

### Отчёты — модуль М4 (роль «Персонал аптеки»)

| Метод и адрес | Что делает |
|---|---|
| `GET /api/manager/reports/summary/` | сводка за период `date_from`/`date_to` (по умолчанию 30 дней) |
| `GET /api/manager/reports/orders.csv` | выгрузка заказов за период, CSV с BOM и `;` — открывается в Excel |

Сводка содержит: `orders_total`, `revenue_total`, `average_order`, `revenue_by_day` (выручка и число заказов по дням), `orders_by_status` (заказы и выручка по каждому статусу), `top_products` (топ-10 по выручке: `product_id`, `product_name`, `quantity`, `revenue`). Отменённые заказы в выручку не попадают, но видны в разбивке по статусам.

## Тесты

```
docker compose exec web python manage.py test --settings=config.settings.test
cd frontend && npm run typecheck && npm run lint && npm test
cd frontend && E2E_BASE_URL=http://localhost:5173 npm run e2e
cd frontend && E2E_BASE_URL=http://localhost:5173 npm run audit:layout
```

Бэкенд: 42 теста API — права (аноним, покупатель, персонал, чужой объект), фильтры и поиск, корзина и правило о двух упаковках, оформление заказа с откатом при нехватке остатка, подмена цены клиентом игнорируется, недопустимые переходы статуса, отчёты и CSV.

Фронтенд: 81 тест в 15 файлах (Vitest + Testing Library + MSW) и 4 сценария Playwright.

`npm run audit:layout` — отдельная проверка адаптивности: открывает десять страниц в Chromium на ширине 360 px и ищет горизонтальное переполнение, обрезанный текст, слишком мелкие цели нажатия, битые картинки и сетку в несколько колонок. Текущий результат — замечаний нет; ссылки внутри предложений («Корзина пуста. В каталог») из проверки размера исключены намеренно.

## Структура

```
backend/            Django: config/ и приложения accounts, catalog, cart, orders, reports
  requirements.txt  зависимости бэкенда
frontend/           React + TypeScript (Vite)
  package.json      зависимости фронтенда
nginx/              конфигурация nginx для стенда
Dockerfile          образ Django: этапы base, dev, prod
docker-compose.yml  окружение разработки
docker-compose.prod.yml  стенд: db, migrate, web, nginx, mailpit
```

## Расширения, которые использованы

Р1 TypeScript · Р2 TanStack Query (оптимистичное обновление корзины) · Р3 режим данных React Router (загрузчики, защита маршрутов, границы ошибок) · Р4 тесты фронтенда (Vitest + MSW) · Р5 e2e Playwright · Р6 разбиение кода (ленивые маршруты, предзагрузка при наведении) · Р7 drf-spectacular (схема и Swagger UI, типы фронтенда генерируются из неё) · Р8 корзина на сервере с переносом гостевой при входе · Р13 Docker Compose (Postgres, gunicorn, nginx со сборкой React).
