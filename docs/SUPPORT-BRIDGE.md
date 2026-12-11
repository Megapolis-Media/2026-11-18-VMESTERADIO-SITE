# Megapolis Support для «Вместе Радио»

Штатный виджет загружается с платформы. Он обращается к `/support-api/*` на том же origin. Node.js-сервер сайта передаёт запросы платформе с отдельным серверным ключом. Обращения, сообщения и коды восстановления хранятся на платформе. Публичный эфирный чат работает отдельно.

Посетители входят в поддержку как гости. Мост хранит токен в first-party HttpOnly cookie и передаёт браузеру только поля гостя и клиентской переписки. В HTTPS cookie получает атрибут `Secure`. Восстановление по коду доступно в штатном виджете. Ошибка ключа возвращает 502 и сохраняет cookie. При отсутствии конфигурации мост возвращает 503, а сайт загружается.

## Параметры выпуска

После выдачи отдельного ключа для `vmesteradio.ru` добавьте в закрытый `/srv/vmesteradio-production/app.env`:

```dotenv
SUPPORT_API_URL=https://help.megapolis.media/websites
SUPPORT_SITE_ORIGIN=https://vmesteradio.ru
SUPPORT_SITE_NAME=Вместе Радио
SUPPORT_API_KEY=
```

Заполните `SUPPORT_API_KEY` выданным ключом на сервере. `SUPPORT_SITE_ORIGIN` должен совпасть с текущим `PUBLIC_ORIGIN`. Базовый URL задаётся без `/api/v1`. Для прямых запросов к платформе префикс составляет `https://help.megapolis.media/websites/api/v1`.

После публикации добавьте в действующий HTTPS-vhost блоки для `/support-api/` и `/.well-known/support-bridge.json` из `deploy/nginx.conf`. Сохраните конфигурацию TLS. Проверьте конфигурацию Nginx и перечитайте её. Если включена CSP, добавьте `https://help.megapolis.media` в `script-src`, а `'self'` — в `connect-src`.

Убедитесь, что публичный маршрут подписи отвечает по HTTPS, затем запустите в каталоге опубликованного релиза:

```sh
docker compose --project-name vmesteradio --env-file /srv/vmesteradio-production/app.env exec -T web node scripts/register-support.mjs
```

Повторная регистрация с тем же ключом и origin безопасна. Успех команды означает `domain.status=healthy` и заполненный `domain.verifiedAt`. После регистрации проверьте одно тестовое обращение и ответ оператора через виджет на домене.

## Локальная проверка

```sh
node --test tests/support-bridge.test.mjs
```

HTTP-тесты запускают изолированный mock на loopback и используют вымышленные данные. Они проверяют подпись, origin, cookie, переписку, восстановление, сохранение cookie при ошибке ключа и повторную регистрацию.
