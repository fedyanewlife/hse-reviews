# ОтзоВышка

Сервис отзывов для выбора дисциплин и преподавателей в ВШЭ.

В текущей версии сервис работает только с отзывами о майнорах ([ADR-0002](docs/adr/0002-collect-only-minor-reviews.md)).

## Локальный запуск

Для запуска требуется запущенный Docker. В корне репозитория создайте файл `.env` и заполните три пустых поля своими значениями.

```dotenv
DB_NAME=hse_reviews
DB_USER=hse_reviews
DB_PASSWORD=
DB_PORT=5432

KEYCLOAK_REALM=hse-reviews
KEYCLOAK_ISSUER_URL=http://localhost:8081/realms/${KEYCLOAK_REALM}
KEYCLOAK_CLIENT_ID=hse-reviews-app
KEYCLOAK_CLIENT_SECRET=
KC_BOOTSTRAP_ADMIN_PASSWORD=
OAUTH_REDIRECT_URL=http://localhost:5173/auth/callback
```

Запустите приложение одной командой.

```sh
docker compose up -d
```

Приложение доступно по адресу `localhost:5173`.

При входе будет доступна учётная запись с логином `test`.
Для входа используйте значение `KC_BOOTSTRAP_ADMIN_PASSWORD` из `.env`.

Для создания новых пользователей перейдите в настройки Keycloak по адресу `localhost:8081`.