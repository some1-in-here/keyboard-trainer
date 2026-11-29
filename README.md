# Keyboard Trainer

Клавиатурный тренажёр на Node.js и Express. Для локального запуска понадобятся Git, Node.js 18 с npm и запущенный Docker. Команды рассчитаны на Bash (Linux, macOS или WSL).

**1. Скачай проект и установи зависимости из lock-файла.**

```bash
git clone --branch docs https://github.com/some1-in-here/keyboard-trainer.git
cd keyboard-trainer
npm ci --legacy-peer-deps
```

**2. Запусти отдельную базу для тренажёра.** MySQL 5.7.44 совместим с драйвером проекта. При первом запуске контейнер импортирует таблицы из `keyboard-trainer.sql`. Порт 3307 должен быть свободен.

```bash
docker run -d --platform linux/amd64 --name keyboard-trainer-db \
  -p 127.0.0.1:3307:3306 \
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes \
  -e MYSQL_DATABASE=keyboard_trainer \
  -e MYSQL_USER=trainer -e MYSQL_PASSWORD=trainer_local \
  -v "$PWD/keyboard-trainer.sql:/docker-entrypoint-initdb.d/schema.sql:ro" \
  --health-cmd='MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP -h 127.0.0.1 -u "$MYSQL_USER" "$MYSQL_DATABASE" -e "SELECT 1 FROM user LIMIT 1"' \
  --health-interval=2s mysql:5.7.44
until [ "$(docker inspect -f '{{.State.Health.Status}}' keyboard-trainer-db)" = healthy ]; do sleep 2; done
```

**3. Создай локальную конфигурацию и запусти приложение.** Команда генерирует отдельные секреты для обоих JWT.

```bash
cat > src/server/.env.json <<ENV
{
  "DB_HOST": "127.0.0.1",
  "DB_PORT": "3307",
  "DB_DATABASE": "keyboard_trainer",
  "DB_USER": "trainer",
  "DB_PASSWORD": "trainer_local",
  "ACCESS_TOKEN_SECRET": "$(node -p "require('crypto').randomBytes(32).toString('hex')")",
  "REFRESH_TOKEN_SECRET": "$(node -p "require('crypto').randomBytes(32).toString('hex')")",
  "PORT": "5000",
  "FISH_TEXT_SECRET": "",
  "EMAIL_ADDRESS": "",
  "EMAIL_PASSWORD": ""
}
ENV
npm run dev
```

После сообщения `DB connected successful` и окончания сборки `build-ts` открой [localhost:5000](http://localhost:5000).

Для загрузки случайных текстов укажи в `src/server/.env.json` ключ [API Ninjas](https://api-ninjas.com/api/loremipsum) с доступом к Lorem Ipsum в `FISH_TEXT_SECRET`. Для восстановления пароля укажи Gmail-адрес в `EMAIL_ADDRESS` и пароль приложения в `EMAIL_PASSWORD`. После изменения настроек перезапусти `npm run dev`.

При следующих запусках достаточно выполнить `docker start keyboard-trainer-db`, дождаться готовности базы и запустить `npm run dev` из корня проекта.
