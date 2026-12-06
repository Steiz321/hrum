# Хрум — специфікація

> Статус: **чернетка на рев'ю**. Після апруву цей файл стає джерелом правди: код, що з ним розходиться, — баг або привід оновити SPEC окремим PR.

## 1. Що це

Telegram Mini App, у якому родина голосує за різдвяне меню. Кожен бачить стопку карток зі стравами й свайпає:

| Дія | Жест | Кнопка | Бал |
|---|---|---|---|
| Пас | вліво | `ПАС` | 0 |
| Хочу | вправо | `ХОЧУ` | 1 |
| Дуже хочу | вгору | ★ | 2 |
| Назад | — | ↶ | повертає попередню картку і попередній стан голосу за неї |

Після останньої картки — **фід**: усі страви від найбільшої кількості балів до найменшої, з тими, хто «за».

Адмін бачить детальну аналітику: хто як проголосував, хто не закінчив, скільки часу думав над карткою.

### Поза скоупом (v1)

- Бот не пише в чат сам, без серверного коду бота (webhook).
- Одне голосування (різдвяне), без створення нових.
- Редагування страв з апки — тільки через `dishes.json` + деплой.
- i18n — інтерфейс однією мовою.

## 2. Архітектура

```
Telegram  ──t.me/<bot>/hrum──▶  Mini App (статика, Vite build)
                                     │  fetch /api/*  (Authorization: tma <initData>)
                                     ▼
                              Cloudflare Worker ──▶ D1 (SQLite)
```

- Один Cloudflare Worker: віддає статику (`[assets]`) і обробляє `/api/*`.
- Хостинг: `hrum.<account>.workers.dev`. Власний домен — пізніше, без змін коду.
- Бот: лише BotFather — `/newbot`, потім `/newapp` з short name `hrum`. Посилання для чату: `t.me/<BOT_USERNAME>/hrum`.
- Free tier Cloudflare вистачає з великим запасом (≈сотні запитів на все голосування).

### Стек

| Шар | Вибір |
|---|---|
| Фронт | Vite + TypeScript, без UI-фреймворку |
| Бекенд | Cloudflare Worker, TypeScript, без фреймворку (ручний роутер) |
| БД | Cloudflare D1, міграції через `wrangler d1 migrations` |
| Тести | Vitest; роути з D1 — `@cloudflare/vitest-plugin` (дозволена dev-залежність) |
| Лінт/формат | ESLint + Prettier |
| Пакети | npm, один `package.json` у корені |

### Структура репо

```
hrum/
  shared/            # типи й константи, спільні для фронту й воркера (API-контракт)
    types.ts
  worker/
    index.ts         # роутер
    auth.ts          # перевірка initData + dev-режим
    routes/          # health, me, votes, events, results, admin
    db.ts            # запити до D1
    ranking.ts       # чиста функція підрахунку рейтингу
  web/
    index.html
    src/
      main.ts        # state machine екранів
      telegram.ts    # обгортка над Telegram.WebApp з перевіркою версій
      api.ts         # клієнт + черга відправки
      api.mock.ts    # мок-API в пам'яті (фаза 2b, тести)
      dom.ts         # хелпери рендеру (лише textContent)
      screens/       # onboarding, swipe, feed, admin
      swipe/         # жести, анімації
      styles.css
    public/
      dishes.json
      img/*.webp
  migrations/
    0001_init.sql
  wrangler.toml
  SPEC.md  CLAUDE.md  README.md
```

## 3. Дані

### 3.1 `web/public/dishes.json`

```ts
type DishId = string;  // ^[a-z0-9-]{1,40}$, унікальний, стабільний
type Dish = {
  id: DishId;
  name: string;
  category: Category;
  desc?: string;       // 1 рядок під назвою
  img?: string;        // "/img/<id>.webp"; без img — ілюстрація-заглушка
  group?: string;      // варіанти однієї страви: "potato", "meat"
};
type Category = "Закуски" | "Салати" | "Гаряче" | "Святвечір" | "Фрукти";
```

- Порядок у файлі = порядок карток. Страви однієї `group` йдуть підряд.
- Воркер імпортує той самий файл при білді. **Усі підрахунки (results, finished, voted, admin) враховують лише голоси за страви, що є в поточному `dishes.json`.** Голоси за видалені страви лишаються в БД, але ігноруються.

### 3.2 Стартовий список (чернетка, фінал — у фазі 4)

| id | Назва | Категорія | Нотатка |
|---|---|---|---|
| red-caviar | Красная икра | Закуски | |
| salo-sandwich | Бутерброды с салом и хреном | Закуски | |
| sprats-sandwich | Бутерброды со шпротами | Закуски | |
| pickles | Соленья | Закуски | Огурчики, помидорчики, перчики, оливки |
| cheese-plate | Сырная тарелка | Закуски | |
| sausage-plate | Колбасная тарелка | Закуски | |
| lisichka | Салат «Лисичка» | Салати | |
| mimosa | Мимоза | Салати | |
| shuba | Шуба | Салати | |
| olivier | Оливье | Салати | |
| potato-mash | Картофельное пюре | Гаряче | group: potato |
| potato-baked | Запечённый картофель с розмарином | Гаряче | group: potato |
| potato-country | Картофель по-деревенски | Гаряче | group: potato |
| potato-dill | Отварной картофель с укропом | Гаряче | group: potato |
| meat-buzhenina | Буженина | Гаряче | group: meat |
| meat-chicken | Курица целиком в духовке | Гаряче | group: meat |
| meat-duck | Утка с яблоками | Гаряче | group: meat |
| meat-french | Мясо по-французски | Гаряче | group: meat |
| kutia | Кутья | Святвечір | набір з укр. магазину |
| mandarins | Мандарины | Фрукти | |
| pineapple | Ананасы | Фрукти | |
| grapes | Виноград | Фрукти | |

Варіанти картоплі й м'яса — пропозиція, обговорюємо окремо.

### 3.3 D1 — `migrations/0001_init.sql`

Одиниці часу: **усі `*_at`, `*_seen`, `client_ts` — unix мілісекунди.** (`auth_date` у Telegram — секунди; конвертується лише в `auth.ts`.)

```sql
CREATE TABLE users (
  tg_id       TEXT PRIMARY KEY,          -- Telegram user id або dev_<slug>
  name        TEXT NOT NULL,
  username    TEXT,
  photo_url   TEXT,
  first_seen  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);

CREATE TABLE votes (
  user_id     TEXT NOT NULL REFERENCES users(tg_id),
  dish_id     TEXT NOT NULL,
  value       INTEGER NOT NULL CHECK (value IN (0, 1, 2)),
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, dish_id)
);

CREATE TABLE events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(tg_id),
  type        TEXT NOT NULL CHECK (type IN
                ('app_open','card_view','swipe','undo','finish','feed_view','share')),
  dish_id     TEXT,
  value       INTEGER CHECK (value IS NULL OR value IN (0, 1, 2)),
  ms_on_card  INTEGER,
  client_ts   INTEGER,
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_events_user ON events(user_id, created_at);
CREATE INDEX idx_votes_dish ON votes(dish_id);
```

`votes` — поточний стан (upsert). `events` — append-only лог для аналітики.

## 4. API

Усі ендпоінти під `/api`, JSON. Усі типи запитів, відповідей і помилок живуть у `shared/types.ts` — це контракт між фронтом і воркером.

### 4.1 Auth

Кожен `/api/*`, крім `/api/health`, вимагає автентифікації. Порядок:

1. Якщо є `Authorization: tma <initData>` — перевіряємо його (нижче). Валідний → користувач. Невалідний → 401. Заголовок `X-Dev-User` у цьому разі **ігнорується**.
2. Інакше, якщо `env.DEV_MODE === "1"` (строге порівняння) **і** hostname запиту `localhost` або `127.0.0.1` — приймаємо `X-Dev-User` (див. 4.1.2).
3. Інакше → 401.

#### 4.1.1 Перевірка initData

За [документацією Telegram](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):

- Розібрати `initData` через `URLSearchParams` (значення URL-декодовані).
- `data_check_string` = усі пари, **крім `hash`** (поле `signature`, якщо є, **входить**), відсортовані за ключем, у форматі `key=value`, з'єднані `\n`.
- `secret = HMAC_SHA256(key="WebAppData", msg=BOT_TOKEN)`; `expected = hex(HMAC_SHA256(key=secret, msg=data_check_string))`; порівняння з `hash` — constant-time.
- `auth_date` (секунди): відхилити, якщо старший за 24 год **або** більший за `now + 60 с`.
- Поле `user` обов'язкове, з числовим `id`; інакше 401.
- `name = trim(first_name + " " + (last_name ?? ""))`, fallback `username`, fallback `"id" + id`.
- Заголовок `Authorization` і `initData` **ніколи не логуються**.

#### 4.1.2 Dev-режим

- `DEV_MODE` задається **лише** в `.dev.vars` (локально). У `wrangler.toml` його немає ніде; тест перевіряє, що без `DEV_MODE` запит із `X-Dev-User` отримує 401.
- `X-Dev-User: <ім'я>` (URL-encoded, 1–32 символи). `tg_id = "dev_" + slug`, де `slug = encodeURIComponent(name.trim().toLowerCase())` — кирилиця не зливається («мама» ≠ «тато»).
- Фронт поза Telegram (`Telegram.WebApp.initData === ""`): ім'я береться з `?dev=<name>` (зберігається в `localStorage["hrum:devUser"]`), інакше показується поле вводу імені. Шле `X-Dev-User` замість `Authorization`.

#### 4.1.3 Користувач і адмін

- Upsert у `users` робиться, лише якщо користувача немає або `last_seen` старший за 5 хв (не на кожен запит).
- Адмін: `tg_id ∈ ADMIN_IDS` (var, id через кому). Інакше `/api/admin/*` → 403.

### 4.2 Помилки

```ts
type ApiError = { error: { code: "unauthorized" | "forbidden" | "not_found" | "bad_request" | "internal"; message: string } };
```

Статуси: 401, 403, 404, 400, 500 відповідно.

### 4.3 Ендпоінти

| Метод | Шлях | Auth | Тіло / відповідь |
|---|---|---|---|
| GET | `/api/health` | ні | → `{ ok: true }` |
| GET | `/api/me` | так | → `Me` |
| PUT | `/api/votes/:dishId` | так | `{ value: 0\|1\|2 }` → `{ ok: true }` (upsert, ідемпотентний) |
| DELETE | `/api/votes/:dishId` | так | → `{ ok: true }`, **також якщо голосу не було** |
| POST | `/api/events` | так | `{ events: ClientEvent[] }` → `{ ok: true, accepted: number }` |
| GET | `/api/results` | так | → `Results` (4.5) |
| GET | `/api/admin/overview` | адмін | → `AdminOverview` (4.6) |

```ts
type Me = {
  user: { id: string; name: string; photoUrl?: string };
  votes: Record<DishId, 0 | 1 | 2>;     // лише страви з поточного dishes.json
  isAdmin: boolean;
  shareUrl: string;                     // https://t.me/<BOT_USERNAME>/hrum
};
```

Валідація:
- `dishId` не з `dishes.json` → 400 (для PUT і DELETE).
- `value` — лише число `0`, `1` або `2` (рядок `"1"`, `true`, `3` → 400).

### 4.4 Події

```ts
type ClientEvent = {
  type: "app_open" | "card_view" | "swipe" | "undo" | "finish" | "feed_view" | "share";
  dishId?: DishId;     // обов'язковий для card_view, swipe, undo
  value?: 0 | 1 | 2;   // обов'язковий для swipe
  msOnCard?: number;   // swipe: 0..600000, інакше зберігається null
  clientTs: number;    // unix ms
};
```

- Тіло не `{ events: array }` або масив довший за 50 → 400 для всього батчу.
- Окремі невалідні події **тихо відкидаються**; відповідь 200 з `accepted` = кількість збережених. Клієнт не ретраїть батч через відкинуті події.

### 4.5 Рейтинг

```ts
type Results = {
  voters: { id: string; name: string; photoUrl?: string; finished: boolean }[];
  totalDishes: number;
  dishes: {
    dishId: DishId;
    score: number;               // Σ value
    superLikes: string[];        // userId; імена й фото — з voters
    likes: string[];             // userId
    nopes: number;
    rank: number;
  }[];
};
```

Порядок `dishes` (чиста функція `worker/ranking.ts`, покрита тестами):
1. `score` ↓
2. кількість `superLikes` ↓
3. кількість `likes` ↓
4. `nopes` ↑
5. порядок у `dishes.json`

`rank` — «спортивна» нумерація **лише за `score`**: однаковий score → однаковий rank, наступний пропускає (1, 1, 3). П'єдестал на фіді — перші 3 елементи масиву за порядком вище, з їхнім `rank`.

Страви без голосів теж у списку (score 0). `finished = true`, якщо користувач має голос за кожну страву поточного `dishes.json`.

### 4.6 Адмінка

```ts
type AdminOverview = {
  users: { id: string; name: string; voted: number; finished: boolean; lastSeen: number }[];
  matrix: Record<string /* userId */, Record<DishId, 0 | 1 | 2>>;
  avgMsOnCard: Record<DishId, number>;
  undos: Record<DishId, number>;
};
```

Адмінка — **екран** у тій самій SPA (не окремий маршрут), кнопка на фіді видима лише при `isAdmin`. Таблиця «людина × страва» з кольоровими клітинками, прогрес кожного, середній час на картку.

Сирі дані — `npx wrangler d1 execute hrum --remote --command "SELECT ..."`.

## 5. Фронт

### 5.0 Безпека рендеру

Будь-які дані користувачів (імена, username, photo_url) і назви страв рендеряться **лише через `textContent` / `setAttribute`** (хелпери в `dom.ts`). `innerHTML` з даними — заборонено. `photo_url` використовується лише якщо починається з `https://`.

### 5.1 Екрани (state machine у `main.ts`)

```
loading ─┬─▶ onboarding (перший раз, localStorage "hrum:onboarded") ─▶ swipe
         ├─▶ swipe   (є страви без голосу → колода лише з них)
         └─▶ feed    (голоси за всі страви)

swipe ──(колода скінчилась)──▶ feed
feed  ──"Переголосувати"──▶ swipe (режим revote: вся колода)
feed  ──"Адмінка" (isAdmin)──▶ admin ──BackButton──▶ feed
```

- `loading`: `tg.ready()`, `tg.expand()`, `GET /api/me`. Нова страва в `dishes.json` → у людини знову є непроголосовані → вона потрапляє в swipe лише з новими картками.
- `onboarding`: 1 екран, 3 підказки (вліво / вправо / вгору), кнопка «Поїхали».
- `swipe` (звичайний режим): колода = страви без голосу, у порядку `dishes.json`.
- `swipe` (режим **revote**): колода = усі страви; на картці бейдж поточного голосу; свайп перезаписує. Режим живе лише в пам'яті: якщо закрити апку посередині, наступний `loading` веде на feed (усі вже проголосовані).
- `feed`: дизайн C — п'єдестал топ-3, далі список; страви з 0 — приглушені, пунктир. `GET /api/results` кожні 10 с, поки `document.visibilityState === "visible"`. «Поділитися в чат» → `tg.openTelegramLink("https://t.me/share/url?url=" + encodeURIComponent(me.shareUrl) + "&text=...")`.

### 5.2 Свайп

- Pointer events на верхній картці; рендеряться 2 картки (поточна + наступна під нею).
- Під час драгу: `translate(dx, dy) rotate(clamp(dx * 0.06, -15°, 15°))`.
- **Домінантна вісь**: якщо `|dy| > |dx|` і `dy < 0` — вертикальна (★), інакше горизонтальна.
- Штамп «ХОЧУ»/«ПАС»/«★» за домінантною віссю, `opacity = min(d / 100, 1)`, де `d` — зсув по цій осі.
- Рішення при відпусканні:
  - вертикаль: `dy < -120px` або `vy < -0.5 px/ms` → ★;
  - горизонталь: `|dx| > 100px` або `|vx| > 0.5 px/ms` → знак визначає ХОЧУ/ПАС;
  - інакше (і будь-який свайп униз) — пружинить назад.
- Кнопки роблять те саме з анімацією вильоту.
- Haptics: `selectionChanged` при перетині порогу, `impactOccurred("medium")` при рішенні.
- «Назад»: стек останніх 10 рішень `{dishId, prevValue | null}`. Undo повертає картку й відновлює `prevValue` (PUT) або видаляє голос (DELETE), якщо його не було. Працює однаково в обох режимах.
- Прогрес `7/22` + бейдж категорії. Попереднє завантаження фото двох наступних карток.

### 5.3 Відправка голосів

- Оптимістично: UI не чекає мережі.
- Черга в `localStorage["hrum:queue:<userId>"]` (прив'язана до користувача).
- **Злиття за `dishId`: у черзі максимум одна операція на страву, остання перемагає** (новий PUT/DELETE замінює попередній незафлашений). Це прибирає гонку undo ↔ ретрай.
- Флаш послідовний (по одному запиту), заголовок auth береться **під час флашу** з поточного `initData`/dev-користувача; у черзі лише метод, шлях, тіло.
- Відповіді:
  - 2xx → видалити з черги;
  - 400 / 404 → видалити з черги (з `console.warn`), не ретраїти;
  - 401 → зупинити флаш, показати «Сесія застаріла — відкрий апку заново»;
  - мережа / 5xx / 429 → ретрай з backoff 1/2/4/8… с, максимум 30 с; також флаш при `online`.
- Події — окремий буфер, батч раз на 5 с і при `visibilitychange: hidden` через `fetch(..., { keepalive: true })`; при помилці мережі батч повертається в буфер (максимум 200 подій, старіші відкидаються).

### 5.4 Telegram API (`telegram.ts`)

Кожен виклик загорнутий у перевірку `tg.isVersionAtLeast(v)`; на старших клієнтах — тихий no-op:

| Метод | Мін. версія |
|---|---|
| `BackButton`, `HapticFeedback` | 6.1 |
| `setHeaderColor(hex)`, `setBackgroundColor` | 6.9 (до того — no-op) |
| `disableVerticalSwipes` | 7.7 (до того свайп вгору може згорнути апку — відома обмеженість старих клієнтів; кнопка ★ працює завжди) |

Поза Telegram `telegram.ts` повертає заглушку з тими самими методами.

### 5.5 Дизайн (варіант C)

| Токен | Значення |
|---|---|
| bg | `#16131C` |
| surface | `#211C2B` / `#2A2435` |
| accent (хочу) | `#FF4D5E` |
| star | `#FFC94D` |
| text / muted | `#FFFFFF` / `#BDB6CC` |
| border | `#3A3446` |
| Заголовки | Unbounded 600/800 |
| Текст | Inter 400–600 |

Апка завжди темна (не бере тему Telegram), `setHeaderColor`/`setBackgroundColor` = bg. Макети: артефакт «Різдвяне меню — свайп, 3 варіанти дизайну», борди C.

## 6. Конфіг і середовища

`wrangler.toml` (без секретів і без `DEV_MODE`):

```toml
name = "hrum"
main = "worker/index.ts"
compatibility_date = "2026-12-01"

[assets]
directory = "web/dist"
binding = "ASSETS"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*"]

[[d1_databases]]
binding = "DB"
database_name = "hrum"
database_id = "<з wrangler d1 create>"
migrations_dir = "migrations"

[vars]
ADMIN_IDS = ""
BOT_USERNAME = ""
```

| Змінна | Прод | Локально (`.dev.vars`, у `.gitignore`) |
|---|---|---|
| `BOT_TOKEN` | `wrangler secret put BOT_TOKEN` | тестовий токен або будь-який рядок |
| `DEV_MODE` | **ніколи** | `1` |
| `ADMIN_IDS` | `[vars]` | `dev_<slug>` для тесту |
| `BOT_USERNAME` | `[vars]` | будь-що |

Локально: `npm run dev` = `vite build --watch` + `wrangler dev` з локальною D1.

## 7. Фази та процес

Кожна фаза — окрема гілка і PR у `main`. Перед мерджем — рев'ю агентом `reviewer` (не бачив процес написання). Знахідки виправляються або явно описуються в PR як відкладені; невиправлених знахідок з безпеки бути не може. Мерджить основна сесія після рев'ю (за дозволом Даниїла від 2026-12-06); сабагенти не мерджать.

Для всіх фаз з кодом «готово» включає: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` зелені.

| # | Фаза | Хто | Гілка | Готово, коли |
|---|---|---|---|---|
| 0 | SPEC | основний агент | `docs/spec` | SPEC змерджено |
| 1 | Каркас | основний агент | `feat/scaffold` | `npm run dev` піднімає порожню сторінку; `GET /api/health` → `{ok:true}`; міграція застосовується локально; `shared/types.ts` містить **усі** типи з §3.1 і §4 (Dish, Category, DishId, Me, тіла запитів, ClientEvent, Results, AdminOverview, ApiError); `dishes.json` зі списком §3.2; тест-валідатор `dishes.json` (regex і унікальність id, `group` підряд, категорії з enum) |
| 2a | Бекенд | сабагент A (worktree) | `feat/backend` | усі ендпоінти §4.3. Тести: initData валідний / підроблений hash / прострочений / з майбутнього / без `user`; `X-Dev-User` без `DEV_MODE` → 401; `tma` має пріоритет над `X-Dev-User`; 403 для не-адміна; валідація `value` і `dishId`; DELETE без голосу → 200; порожня БД для results і admin; голоси за видалені страви не враховуються; рейтинг — усі 5 правил і rank 1,1,3; events: невалідні відкидаються, `accepted` коректний |
| 2b | Фронт | сабагент B (worktree), паралельно з 2a | `feat/frontend` | onboarding, swipe (обидва режими), feed, admin за §5 проти `api.mock.ts` (вмикається `VITE_MOCK_API=1`). Тести (Vitest + jsdom) на: злиття черги за `dishId`, обробку 400/401/5xx, undo з відновленням `prevValue`, вибір домінантної осі й порогів свайпу, рендер імен без `innerHTML` (ім'я `<img onerror>` показується як текст) |
| 3 | Інтеграція | основний агент | `feat/integration` | фронт на реальному API локально (`DEV_MODE`); README з покроковим деплоєм: `wrangler d1 create`, `d1 migrations apply --remote`, `secret put BOT_TOKEN`, `[vars]`, `deploy`, BotFather `/newapp`. **Перевірку в Telegram робить Даниїл** після деплою |
| 4 | Контент | основний агент | `feat/content` | фінальний `dishes.json`; фото в `web/public/img` (webp ≤80 КБ); тест: кожен `img` існує й ≤80 КБ; ліцензії в `web/public/img/CREDITS.md` |

2a і 2b стартують лише після мерджу фази 1, бо обидві спираються на `shared/types.ts`.

## 8. Відкриті питання

1. Мова назв страв: як у списку (рос.) чи українською?
2. Хто адміни, крім Даниїла?
3. Фінальні варіанти картоплі й м'яса.
4. Чи показувати на фіді «список покупок» (кутя — набір з укр. магазину тощо)?
