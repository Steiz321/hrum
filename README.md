# Хрум

Telegram Mini App для сімейного вибору різдвяного меню: свайпаєш страви як у Tinder, у кінці бачиш спільний рейтинг.

Стек: Vite + TypeScript, Cloudflare Workers, D1. Специфікація: [SPEC.md](./SPEC.md).

## Локальний запуск

Потрібен Node.js 22+.

```sh
npm install
cp .dev.vars.example .dev.vars     # DEV_MODE=1, тестовий токен
npm run db:migrate:local           # локальна D1
npm run dev                        # http://localhost:8787
```

Поза Telegram апка працює в dev-режимі: відкрий `http://localhost:8787/?dev=Даниїл`.

Тільки фронт на мок-API (без воркера): `npm run dev:web`.

## Перевірки

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

## Деплой

Див. розділ «Деплой» (додається у фазі 3).
