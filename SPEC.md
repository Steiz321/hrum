# Хрум — специфікація

> Статус: **чернетка на рев'ю**. Після апруву цей файл стає джерелом правди: код, що з ним розходиться, — баг або привід оновити SPEC окремим PR.

## 1. Що це

Telegram Mini App, у якому родина голосує за різдвяне меню. Кожен бачить стопку карток зі стравами й свайпає:

| Дія | Жест | Кнопка | Бал |
|---|---|---|---|
| Пас | вліво | `ПАС` | 0 |
| Хочу | вправо | `ХОЧУ` | 1 |
| Дуже хочу | вгору | ★ | 2 |
| Назад | — | ↶ | скасовує останній голос |

Після останньої картки — **фід**: усі страви від найбільшої кількості балів до найменшої, з іменами тих, хто «за».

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
- Бот: лише BotFather — `/newbot`, потім `/newapp` з short name `hrum`. Посилання для чату: `t.me/<bot>/hrum`.
- Free tier Cloudflare вистачає з великим запасом (≈сотні запитів на все голосування).

### Стек

| Шар | Вибір |
|---|---|
| Фронт | Vite + TypeScript, без UI-фреймворку |
| Бекенд | Cloudflare Worker, TypeScript, без фреймворку (ручний роутер) |
| БД | Cloudflare D1, міграції через `wrangler d1 migrations` |
| Тести | Vitest (юніт-тести на auth, рейтинг, валідацію) |
| Лінт/формат | ESLint + Prettier |
| Пакети | npm, один `package.json` у корені |

### Структура репо

```
hrum/
  shared/            # типи й константи, спільні для фронту й воркера (API-контракт)
    types.ts
  worker/
    index.ts         # роутер
    auth.ts          # перевірка initData
    routes/          # me, votes, events, results, admin
    db.ts            # запити до D1
    ranking.ts       # чиста функція підрахунку рейтингу
  web/
    index.html
    src/
      main.ts        # state machine екранів
      telegram.ts    # обгортка над Telegram.WebApp
      api.ts         # клієнт + черга відправки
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
type Dish = {
  id: string;          // kebab-case, стабільний; ^[a-z0-9-]{1,40}$
  name: string;        // як показуємо
  category: Category;
  desc?: string;       // 1 рядок під назвою
  img?: string;        // "/img/<id>.webp"; без img — ілюстрація-заглушка
  group?: string;      // для варіантів однієї страви: "potato", "meat"
};
type Category = "Закуски" | "Салати" | "Гаряче" | "Святвечір" | "Фрукти";
```

Порядок у файлі = порядок карток. Страви однієї `group` йдуть підряд.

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

```sql
CREATE TABLE users (
  tg_id       TEXT PRIMARY KEY,          -- Telegram user id (або dev_<name>)
  name        TEXT NOT NULL,
  username    TEXT,
  photo_url   TEXT,
  first_seen  INTEGER NOT NULL,          -- unix ms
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
  type        TEXT NOT NULL,             -- див. 4.4
  dish_id     TEXT,
  value       INTEGER,
  ms_on_card  INTEGER,
  client_ts   INTEGER,                   -- час на клієнті
  created_at  INTEGER NOT NULL           -- час на сервері
);
CREATE INDEX idx_events_user ON events(user_id, created_at);
CREATE INDEX idx_votes_dish ON votes(dish_id);
```

`votes` — поточний стан (upsert). `events` — append-only лог для аналітики.

## 4. API

Усі ендпоінти під `/api`, JSON. Типи живуть у `shared/types.ts` — це контракт між фронтом і воркером.

### 4.1 Auth

- Заголовок: `Authorization: tma <initData>` (сирий рядок `Telegram.WebApp.initData`).
- Перевірка за [документацією Telegram](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
  `secret = HMAC_SHA256(key="WebAppData", msg=BOT_TOKEN)`,
  `hash == hex(HMAC_SHA256(key=secret, msg=data_check_string))`, порівняння constant-time.
- `auth_date` не старший за 24 год.
- З `user` беремо `id`, `first_name`, `last_name`, `username`, `photo_url`. Кожен успішний запит робить upsert у `users` (`last_seen`).
- **Dev-режим:** якщо `DEV_MODE=1`, приймається `X-Dev-User: <ім'я>` → `tg_id = dev_<slug>`. У проді `DEV_MODE` вимкнений.
- Адмін: `tg_id ∈ ADMIN_IDS` (env, через кому). Інакше `/api/admin/*` → 403.

### 4.2 Помилки

```json
{ "error": { "code": "unauthorized", "message": "..." } }
```

Коди: `unauthorized` 401, `forbidden` 403, `not_found` 404, `bad_request` 400, `internal` 500.

### 4.3 Ендпоінти

| Метод | Шлях | Тіло / відповідь |
|---|---|---|
| GET | `/api/me` | → `{ user: User, votes: Record<dishId, 0\|1\|2>, isAdmin: boolean }` |
| PUT | `/api/votes/:dishId` | `{ value: 0\|1\|2 }` → `{ ok: true }` (upsert, ідемпотентний) |
| DELETE | `/api/votes/:dishId` | → `{ ok: true }` (для «назад») |
| POST | `/api/events` | `{ events: ClientEvent[] }` (≤50) → `{ ok: true, accepted: number }` |
| GET | `/api/results` | → `Results` (4.5) |
| GET | `/api/admin/overview` | → `AdminOverview` (4.6) |

Валідація: `dishId` має бути в `dishes.json` (воркер імпортує той самий файл при білді), інакше 400.

### 4.4 Події

```ts
type ClientEvent = {
  type: "app_open" | "card_view" | "swipe" | "undo" | "finish" | "feed_view" | "share";
  dishId?: string;
  value?: 0 | 1 | 2;
  msOnCard?: number;   // для swipe: від card_view до рішення
  clientTs: number;
};
```

### 4.5 Рейтинг

```ts
type Results = {
  voters: { id: string; name: string; photoUrl?: string; finished: boolean }[];
  totalDishes: number;
  dishes: {
    dishId: string;
    score: number;                       // Σ value
    superLikes: string[];                // імена
    likes: string[];
    nopes: number;
    rank: number;                        // 1-based, однакові бали = однаковий rank
  }[];
};
```

Сортування (чиста функція `worker/ranking.ts`, покрита тестами):
1. `score` ↓
2. кількість `superLikes` ↓
3. кількість `likes` ↓
4. `nopes` ↑
5. порядок у `dishes.json`

Страви, за які ще ніхто не голосував, теж у списку (score 0).
`finished = true`, якщо користувач проголосував за всі страви.

### 4.6 Адмінка

```ts
type AdminOverview = {
  users: { id: string; name: string; voted: number; finished: boolean; lastSeen: number }[];
  matrix: Record<userId, Record<dishId, 0 | 1 | 2>>;
  avgMsOnCard: Record<dishId, number>;
  undos: Record<dishId, number>;
};
```

Сторінка `/admin` у тому ж бандлі: таблиця «людина × страва» з кольоровими клітинками, прогрес кожного, середній час на картку. Відкривається з Mini App (кнопка видима тільки якщо `isAdmin`).

Сирі дані — `npx wrangler d1 execute hrum --remote --command "SELECT ..."`.

## 5. Фронт

### 5.1 Екрани (state machine у `main.ts`)

```
loading ──▶ onboarding (лише перший раз, прапорець у localStorage)
        └─▶ swipe ──(усі картки)──▶ feed ◀──▶ admin (якщо isAdmin)
                     ▲                │
                     └──"переголосувати"
```

- `loading`: `tg.ready()`, `GET /api/me`. Картки, за які вже є голос, пропускаються — можна закрити апку й продовжити.
- `onboarding`: 1 екран, 3 підказки (вліво / вправо / вгору), кнопка «Поїхали».
- `swipe`: див. 5.2.
- `feed`: дизайн C — п'єдестал топ-3, далі список; страви з 0 — приглушені, пунктир. Оновлення `GET /api/results` кожні 10 с, поки вкладка видима (`visibilitychange`). Кнопка «Поділитися в чат» → `tg.openTelegramLink("https://t.me/share/url?url=<лінк апки>&text=...")`. Telegram `BackButton` веде назад до свайпу, якщо є непроголосовані.

### 5.2 Свайп

- Pointer events на верхній картці; рендеряться 2 картки (поточна + наступна під нею).
- Під час драгу: `translate(dx, dy) rotate(clamp(dx * 0.06, -15°, 15°))`. Штамп «ХОЧУ»/«ПАС»/«★» з `opacity = min(|d| / 100, 1)`.
- Рішення: `|dx| > 100px` або швидкість `> 0.5 px/ms`; вгору — `dy < -120px`. Інакше пружинить назад.
- Кнопки роблять те саме з анімацією вильоту.
- Haptics: `selectionChanged` при перетині порогу, `impactOccurred("medium")` при рішенні.
- «Назад»: стек останніх 10 рішень у пам'яті → `DELETE /api/votes/:id`, картка повертається.
- Прогрес: крапки/лічильник `7/22` + бейдж категорії.
- Попереднє завантаження фото двох наступних карток.
- `tg.disableVerticalSwipes()` — щоб свайп вгору не згортав апку. `tg.expand()` на старті.

### 5.3 Відправка голосів

- Оптимістично: UI не чекає мережі.
- Черга в `localStorage` (`hrum:queue`), флаш одразу + ретраї з backoff 1/2/4/8 с, максимум 30 с; при `online` — флаш.
- Голоси — `PUT`, тож повтори безпечні. Події — батчем раз на 5 с і при `visibilitychange: hidden` (`navigator.sendBeacon` не підходить через заголовок auth → `fetch(..., { keepalive: true })`).

### 5.4 Дизайн (варіант C)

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

Апка завжди темна (не бере тему Telegram), але `tg.setHeaderColor` і `setBackgroundColor` = bg. Макети: артефакт «Різдвяне меню — свайп, 3 варіанти дизайну», борди C.

## 6. Конфіг і середовища

`wrangler.toml`: `name = "hrum"`, `[assets] directory = "web/dist"`, D1 binding `DB`.

| Змінна | Де | Опис |
|---|---|---|
| `BOT_TOKEN` | secret | токен бота з BotFather |
| `ADMIN_IDS` | var | tg id адмінів через кому |
| `DEV_MODE` | var / `.dev.vars` | `1` лише локально |

Локально: `npm run dev` = `vite build --watch` + `wrangler dev` з локальною D1.

## 7. Фази та процес

Кожна фаза — окрема гілка і PR у `main`. Мердж робить лише Даниїл. Перед відкриттям PR — рев'ю окремим агентом-рев'юером (не бачив процес написання; перевіряє відповідність SPEC, безпеку, баги, тести). Знахідки виправляються або описуються в PR.

| # | Фаза | Хто | Гілка | Готово, коли |
|---|---|---|---|---|
| 0 | SPEC | основний агент | `docs/spec` | SPEC змерджено |
| 1 | Каркас | основний агент | `feat/scaffold` | `npm run dev` піднімає порожню сторінку + `/api/health`; міграція застосовується; `npm test`, `npm run lint` зелені; `shared/types.ts` повністю описує API з розділу 4 |
| 2a | Бекенд | сабагент A (worktree) | `feat/backend` | усі ендпоінти з 4.3; тести на auth (валідний/підроблений/прострочений initData), рейтинг (усі правила сортування), валідацію |
| 2b | Фронт | сабагент B (worktree), паралельно з 2a | `feat/frontend` | onboarding, swipe, feed за 5.x проти мок-API на типах із `shared/`; працює в браузері з `DEV_MODE` |
| 3 | Інтеграція | основний агент | `feat/integration` | фронт на реальному API; адмінка; README з покроковим деплоєм; перевірено в Telegram на `workers.dev` |
| 4 | Контент | основний агент | `feat/content` | фінальний `dishes.json`, фото в `web/public/img` (webp ≤80 КБ, ліцензії в `web/public/img/CREDITS.md`) |

2a і 2b стартують лише після мерджу фази 1, бо обидві спираються на `shared/types.ts`.

## 8. Відкриті питання

1. Мова назв страв: як у списку (рос.) чи українською?
2. Хто адміни, крім Даниїла?
3. Фінальні варіанти картоплі й м'яса.
4. Чи показувати на фіді «список покупок» (кутя — набір з укр. магазину тощо)?
