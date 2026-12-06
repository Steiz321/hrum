# Хрум — правила для агентів

- `SPEC.md` — джерело правди. Не відступай від нього мовчки: якщо щось треба змінити, напиши це в описі PR і запропонуй правку SPEC.
- Працюй тільки у своїй гілці фази (див. SPEC §7). Ніколи не пуш у `main`, не мерджи PR.
- `shared/types.ts` — контракт API. Змінювати його лише у фазі 1 або окремим узгодженим PR.
- TypeScript strict, без `any` без коментаря чому.
- Без нових залежностей, якщо можна обійтись платформою (WebCrypto, fetch, DOM).
- Секрети (`BOT_TOKEN`) — у проді лише через `wrangler secret`, локально — у `.dev.vars` (в `.gitignore`). Ніколи в коді чи `wrangler.toml`. `DEV_MODE` — лише в `.dev.vars`.
- Ніколи не логувати `Authorization` / `initData`.
- Дані користувачів рендерити лише через `textContent`/`setAttribute`, `innerHTML` з даними заборонено.
- Перед PR: `npm run lint && npm run typecheck && npm test && npm run build` мають бути зелені, і пройдено рев'ю агентом `reviewer`.
- Опис PR: що зроблено, як перевірити локально, відхилення від SPEC (якщо є).
- Коміти — Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`).
