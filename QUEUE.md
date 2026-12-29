# Черга OziTrust

## У роботі — продовжити на іншій машині

Стан на 29.12.2026. Обидві перевірки незавершені. Не публікуй попередні спостереження як остаточну рекомендацію. Завантаж файли заново, звір SHA-256, продовж за AGENTS.md та docs/leanrea/README.md. Після публікації заміни відповідний пункт посиланнями на звіти.

### 1. [TailRemote](https://github.com/LewisOrton/tailremote)

[Реліз v2.5.1](https://github.com/LewisOrton/tailremote/releases/tag/v2.5.1) · коміт `28e6ea60d7825843161a8447ddccc0a96d4c4b8b`.

Обидва SHA-256 збіглися з GitHub API та SHA256SUMS.txt.

- `TailRemote-2.5.1-arm64.zip` — `b4f7c078cc2a1cf215716d81587f24fb51bdbf5b9bee63069aad94ed737657d1`. GitHub CLI підтвердив атестацію release.yml, workflow_dispatch з main на SHA тегу. На macOS після розпакування через ditto перевірка codesign --verify --deep --strict поза пісочницею успішна, Red Dawn Digital LLC (SM85ZMALZ9). У пісочниці результат був хибно негативним.
- `TailRemote-2.5.1-windows-x64.zip` — `a7ba23e4ae1d801e89138222b230451d15a4d8d79633210f8ff35c3d780b800d`. Атестацію за digest не знайдено (HTTP 404). Оглянути TailRemote.exe, tailremote.com (PE), Web/app.js та підпис.

[CI Checks](https://github.com/LewisOrton/tailremote/actions/runs/52005078065) має помилку macOS HostHTTPServerTests, хоча обидва запуски Release успішні. З’ясувати причину, звірити підпис і залежності. Перевірити стандартний Tailscale Serve, доступ без підтверджень, опціональний Direct Mode HTTP та привілеї Remote Unlock. [Відоме попередження](https://github.com/LewisOrton/tailremote/security/advisories/GHSA-jf8j-f946-vph2) стосується Linux до 2.3.0.

### 2. [RustDesk](https://github.com/rustdesk/rustdesk)

[Реліз 1.5.5](https://github.com/rustdesk/rustdesk/releases/tag/1.5.5) · коміт `c8fcee54fa301850cbe22190e0c2dc38ba4f67bf` · підмодуль hbb_common `4aa4ed26519b15ede45ca3fa5b955c687b4cd3ae`.

- `rustdesk-1.5.5-x86_64.msi` — `ce62a2b8a9071c295eb7a8661854005caeca502a27d99fee377ebc5e775efa8b`. У CAB 104 файли. Перевірити RustDesk.exe, librustdesk.dll, WindowInjection.dll, драйвери, Binary.Custom_Actions_Dll, дії служби й брандмауера. Потоки підпису є, довіру ще не перевірено.
- `rustdesk-1.5.5-aarch64.dmg` — `9ba7e31579d205f8e45aa2701f476f0bd42800f816a98167adec51202c98eb0a`. Для аналізу виділено RustDesk, service, liblibrustdesk.dylib та App.framework. Повторно розпакувати на новій машині.

Хеші обох файлів збіглися з GitHub API. Перевірити обидва записи rustdesk-update.json та його підпис. GitHub CLI не знайшов атестацій (HTTP 404), запит Actions за SHA не повернув запусків. Це не доводить локальну збірку. Зіставити Cargo.lock, SBOM, залежності Git, повторити OSV, перевірити мережеві канали, дані серверів реєстрації та ретрансляції, LAN discovery, дозволи й автозапуск.

## Відкладено

- [Smooth](https://github.com/fursonek/smooth) — лише додано в чергу. Не починати без окремого запиту користувача.
