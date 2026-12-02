# Практическая работа №14. Fetch API — ответы на вопросы

---

## 1. В чём разница между Fetch API и XMLHttpRequest? Какие преимущества даёт Fetch API?

`XMLHttpRequest` (XHR) — старый API на событиях: результат приходит через `onload`, `onerror`, `onprogress`, а данные читаются из `xhr.status` и `xhr.responseText`. `fetch` — современный API на промисах: возвращает `Promise<Response>` и хорошо сочетается с `async/await`.

| Критерий | XHR | Fetch |
|---|---|---|
| Модель | события и колбэки | промисы, `async/await` |
| Читаемость | вложенные колбэки | линейный код, `try/catch` |
| Ошибки HTTP | проверять `status` вручную | тоже вручную через `response.ok` |
| Отмена | `xhr.abort()` | `AbortController` + `signal` |
| Прогресс отправки | `xhr.upload.onprogress` | **нет** (только XHR или Streams) |
| Форматы | `responseText`, `responseXML` | `json()`, `text()`, `blob()`, `arrayBuffer()`, `formData()` |
| Потоковое чтение | нет | `response.body` — `ReadableStream` |
| Композиция | вручную | `Promise.all`, `Promise.race`, `allSettled` |
| Service Worker | ограниченно | полноценно (`Request` / `Response`) |

Преимущества `fetch`:

1. **Промисы и `async/await`** — запросы легко объединять в цепочки и параллельные группы.
2. **Единые объекты `Request`, `Response`, `Headers`** — их можно клонировать, кэшировать и подменять в тестах.
3. **Потоки** — чтение ответа по частям: большие файлы, SSE, стриминг.
4. **Стандартная отмена** через `AbortController` — одинаково для любых запросов.
5. **Предсказуемая работа с CORS**: `credentials`, `mode`, `cache` — явные опции.
6. **Работа в Service Worker** — основа офлайн-режима и PWA.

Ограничения: у `fetch` нет опции `timeout`, нет события прогресса **отправки**, а HTTP-ошибки не отклоняют промис.

```javascript
// XHR
const xhr = new XMLHttpRequest();
xhr.open('GET', '/api/posts/1');
xhr.onload = () => console.log(JSON.parse(xhr.responseText));
xhr.onerror = () => console.error('сеть');
xhr.send();

// Fetch — то же самое, но короче и с await
try {
  const response = await fetch('/api/posts/1');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  console.log(await response.json());
} catch (error) {
  console.error(error.name, error.message);
}
```

---

## 2. Как обрабатываются ошибки в Fetch API и почему 404 не вызывает reject?

Промис `fetch` отклоняется **только когда ответа не было вообще**: ошибка DNS, нет сети, запрос заблокирован CORS, соединение сброшено, сработал `AbortController`. Во всех этих случаях приходит `TypeError: Failed to fetch`.

Если сервер ответил — пусть даже статусом 500 — это **успешно завершённый HTTP-обмен**: промис выполняется, а статус лежит в `response.status`. Поэтому `404` не вызывает reject: с точки зрения протокола запрос дошёл, и сервер корректно сообщил «не найдено». Проверять статус — обязанность кода.

| Ситуация | Что происходит | Как обрабатывать |
|---|---|---|
| DNS / сеть / CORS | reject, `TypeError` | `try/catch`, сообщение «проверьте соединение» |
| 4xx / 5xx | resolve, `response.ok === false` | `if (!response.ok) throw new HttpError(response)` |
| Невалидный JSON | reject при `response.json()` (`SyntaxError`) | отдельный `try/catch` вокруг парсинга |
| Отмена | reject, `AbortError` | игнорировать, если отмена ожидаемая |
| Свой таймаут | reject, `TimeoutError` | повторить или показать ошибку |

```javascript
class HttpError extends Error {
  constructor(response) {
    super(`HTTP ${response.status} ${response.statusText}`);
    this.name = 'HttpError';
    this.status = response.status;
  }
}

async function getJson(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    // ответа не было: сеть, DNS, CORS
    throw new TypeError(`Сеть недоступна: ${error.message}`);
  }

  if (!response.ok) throw new HttpError(response);

  try {
    return await response.json();
  } catch (error) {
    throw new SyntaxError('Сервер вернул не JSON');
  }
}
```

---

## 3. Какие HTTP-методы поддерживает Fetch API и когда используется каждый?

`fetch` поддерживает любой метод: `method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'` или произвольную строку. Ограничение одно: тело (`body`) запрещено у `GET` и `HEAD`.

| Метод | Назначение | Тело | Идемпотентность |
|---|---|---|---|
| `GET` | получить данные | нет | да |
| `POST` | создать ресурс, отправить форму, выполнить действие | да | нет |
| `PUT` | заменить ресурс целиком | да | да |
| `PATCH` | частично изменить ресурс | да | обычно нет |
| `DELETE` | удалить ресурс | редко | да |
| `HEAD` | получить только заголовки | нет | да |
| `OPTIONS` | preflight-запрос CORS, узнать возможности сервера | нет | да |

```javascript
await fetch('/api/posts', { method: 'GET' });

await fetch('/api/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Новый пост', userId: 1 })
});

await fetch('/api/posts/1', { method: 'DELETE' });
```

---

## 4. Как работать с заголовками запроса и ответа?

**Заголовки запроса** задаются объектом, массивом пар или через `Headers` (удобно, когда нужно добавлять и удалять значения).

```javascript
const headers = new Headers({
  'Content-Type': 'application/json',
  Accept: 'application/json'
});
headers.set('Authorization', 'Bearer token');
headers.append('X-Request-Id', crypto.randomUUID());

await fetch('/api/posts', { method: 'POST', headers, body: JSON.stringify(data) });
```

Полезные заголовки запроса:

- `Content-Type` — тип тела (`application/json`, `multipart/form-data`, `text/plain`);
- `Accept` — какой формат ответа ожидаем;
- `Authorization` — `Basic …` или `Bearer …`;
- `If-None-Match` / `If-Modified-Since` — условные запросы для кэша (ответ `304`);
- `Idempotency-Key` — защита от двойного создания при повторе;
- `X-Request-Id` — сквозная трассировка запроса на сервере.

**Заголовки ответа** читаются из `response.headers`:

```javascript
const response = await fetch('/api/users');
console.log(response.headers.get('content-type'));   // application/json; charset=utf-8
console.log(response.headers.get('content-length'));

response.headers.forEach((value, name) => console.log(name, value));
```

Ограничения:

- `Set-Cookie` браузер скрывает всегда — прочитать его из JavaScript нельзя;
- на кросс-доменном запросе видны только «простые» заголовки (`Content-Type`, `Content-Length`, `Cache-Control`, `Date` и др.), остальные — лишь если сервер прислал `Access-Control-Expose-Headers`;
- `Headers` регистронезависимы: `get('Content-Type')` и `get('content-type')` — одно и то же.

---

## 5. В чём разница между PUT и PATCH и когда применять каждый?

`PUT` — **полная замена** ресурса: клиент присылает объект целиком, а поля, которых в теле нет, считаются удалёнными. `PATCH` — **частичное изменение**: сервер меняет только переданные поля.

```javascript
// PUT: передаём все поля, иначе часть данных потеряется
await fetch('/api/users/1', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    id: 1,
    name: 'Иван',
    email: 'ivan@example.com',
    phone: '+7 999 000-00-00'
  })
});

// PATCH: меняем только телефон
await fetch('/api/users/1', {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/merge-patch+json' },
  body: JSON.stringify({ phone: '+7 999 111-11-11' })
});
```

Когда что:

- **PUT** — когда у клиента есть полное представление ресурса: настройки, профиль, документ, который перезаписывается.
- **PATCH** — когда нужно изменить одно-два поля: меньше трафика и ниже риск затереть чужие изменения.
- `PUT` идемпотентен: повтор того же запроса даёт тот же результат. `PATCH` может быть неидемпотентным (например, «увеличить счётчик на 1»).
- Для `PATCH` полезен `Content-Type: application/merge-patch+json` (RFC 7386) — он явно описывает семантику слияния.

---

## 6. Как реализовать авторизацию в Fetch API (Basic, Bearer, OAuth2)?

**Basic Auth** — логин и пароль в base64 в заголовке `Authorization`. Это кодирование, а не шифрование: только по HTTPS и лучше не в браузерных приложениях.

```javascript
const token = btoa(`${login}:${password}`);
await fetch('/api/profile', { headers: { Authorization: `Basic ${token}` } });
```

**Bearer / JWT** — самый частый вариант для SPA и мобильных клиентов.

```javascript
await fetch('/api/profile', {
  headers: { Authorization: `Bearer ${accessToken}` }
});
```

**OAuth 2.0 / OIDC** — токен выдаёт провайдер. Клиент получает короткоживущий `access_token` и `refresh_token`, обновляет его перед истечением, а при `401` делает одну попытку refresh и повторяет запрос. Для SPA и мобильных приложений — Authorization Code + PKCE.

**Cookies** — сервер ставит `httpOnly; Secure; SameSite`, а fetch отправляет их с опцией `credentials`:

```javascript
await fetch('/api/profile', { credentials: 'include' });
```

Правила безопасности:

- не хранить токены в `localStorage`, если можно обойтись `httpOnly`-cookie;
- не вшивать секреты (client_secret, API-ключи) в клиентский код — он публичен;
- всегда HTTPS;
- при `401` не зацикливаться: один refresh, затем выход;
- не логировать `Authorization` в консоль и аналитику.

---

## 7. Какие способы отмены запросов существуют и когда их применять?

Отмена выполняется через `AbortController`: его `signal` передаётся в `fetch`, а `abort()` прерывает запрос — промис отклоняется с `AbortError`.

```javascript
const controller = new AbortController();
const promise = fetch('/api/search?q=js', { signal: controller.signal });

controller.abort();                              // отмена
await promise.catch((e) => console.log(e.name)); // 'AbortError'
```

Способы:

1. **Ручная отмена** — `controller.abort()` по действию пользователя (уход со страницы, кнопка «Отменить»).
2. **Таймаут** — `AbortSignal.timeout(5000)` или `setTimeout(() => controller.abort(), 5000)`.
3. **Комбинация сигналов** — `AbortSignal.any([userSignal, AbortSignal.timeout(5000)])`.
4. **Отмена устаревших запросов** — в поиске с автодополнением: новый ввод отменяет предыдущий запрос.
5. **XHR** — `xhr.abort()` (для fetch аналог — `AbortController`).

Когда это критично: поиск «на лету», переход между страницами, размонтирование компонента, длинная загрузка, гонка запросов за одни данные, ограничение времени ожидания.

Важно: отменённый запрос нельзя «возобновить» — контроллер одноразовый; и отмена не останавливает обработку на сервере, если она уже началась.

---

## 8. Как работать с разными форматами данных (JSON, FormData, Blob, ArrayBuffer)?

**Чтение ответа** — тело можно прочитать только один раз:

```javascript
const response = await fetch('/api/data');

await response.json();        // объект/массив из JSON
await response.text();        // строка (HTML, CSV, текст ошибки)
await response.blob();        // Blob — картинки, файлы
await response.arrayBuffer(); // ArrayBuffer — бинарные протоколы
await response.formData();    // multipart-ответ
```

Если нужно и то и другое — сначала `response.clone()`.

**Тело запроса:**

```javascript
// JSON
await fetch('/api/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Заголовок' })
});

// FormData: Content-Type ставит браузер (multipart + boundary)
const formData = new FormData();
formData.append('title', 'Заголовок');
formData.append('file', fileInput.files[0]);
await fetch('/api/upload', { method: 'POST', body: formData });

// Blob / File
await fetch('/api/raw', {
  method: 'PUT',
  body: new Blob(['текст'], { type: 'text/plain' })
});

// query-параметры
const params = new URLSearchParams({ q: 'fetch', _limit: '5' });
await fetch(`/api/posts?${params}`);
```

Особенности: `response.json()` парсит тело и бросает `SyntaxError` на невалидном JSON; `blob()` удобен для `URL.createObjectURL()`; `arrayBuffer()` — для шифрования, WebAssembly и бинарных форматов.

---

## 9. Как оптимизировать производительность при множественных запросах?

1. **Параллельность.** Независимые запросы — через `Promise.all`; если важен каждый результат отдельно — `Promise.allSettled`.

```javascript
const [user, posts, todos] = await Promise.all([
  getJson('/api/users/1'),
  getJson('/api/posts?userId=1'),
  getJson('/api/todos?userId=1')
]);
```

2. **Убрать «водопад».** Последовательная цепочка из независимых запросов — главный источник задержек: `Promise.all` даёт время ≈ самому медленному запросу вместо суммы.

3. **Ограничение параллелизма.** 50 одновременных запросов конкурируют за соединения; полезно ограничивать очередь (5–6 на домен) или использовать HTTP/2-мультиплексирование.

4. **Кэширование.**
   - HTTP-кэш: `Cache-Control`, `ETag` + `If-None-Match` (ответ `304` без тела);
   - клиентский кэш с TTL (реализован в `createFetchCache`);
   - дедупликация одновременных одинаковых запросов;
   - `stale-while-revalidate`: показываем кэш и обновляем в фоне.

5. **Отмена устаревших запросов.** `AbortController` для предыдущего поиска или страницы — меньше нагрузки и никаких «мигающих» старых данных.

6. **Пагинация и фильтрация на сервере.** `_limit`, `_page`, `q` вместо загрузки всего массива.

7. **Сжатие и формат.** `Accept-Encoding: gzip/br` (браузер делает сам), выбор полей (`fields=`), отказ от лишних вложенных объектов.

8. **Предзагрузка.** `prefetch`, `preload`, `<link rel="preconnect">` к API-домену.

9. **Измерение.** `performance.now()` вокруг запросов и `PerformanceObserver` для реальных метрик — оптимизировать стоит только измеренное.

---

## 10. Лучшие практики работы с Fetch API в production

1. **Всегда проверять `response.ok`** и превращать HTTP-ошибку в исключение — иначе 500 выглядит как успех.
2. **Оборачивать в `try/catch`** и различать три класса ошибок: сеть (`TypeError`), HTTP (`HttpError`), парсинг (`SyntaxError`).
3. **Всегда задавать таймаут** через `AbortController` / `AbortSignal.timeout` — «вечный» запрос подвешивает интерфейс.
4. **Повторять только безопасное**: сетевые сбои, `408`, `429`, `5xx`; с экспоненциальной задержкой, джиттером и учётом `Retry-After`. `POST` без ключа идемпотентности не повторять.
5. **Один API-клиент** на приложение: базовый URL, общие заголовки, обновление токена, единая модель ошибок, логирование.
6. **Не хранить секреты на клиенте**; токены — в `httpOnly`-cookie; всегда HTTPS.
7. **Правильно настроить CORS**: `Access-Control-Allow-Origin` с конкретным origin, `Allow-Headers`, `Allow-Methods`, `Expose-Headers`, preflight-кеш.
8. **Валидировать данные с сервера** (схема/Zod) — API может вернуть неожиданную структуру.
9. **Экранировать данные при выводе** (`textContent` или экранирование) — защита от XSS через содержимое ответа.
10. **Состояния интерфейса**: загрузка, пусто, ошибка; блокировать кнопку на время запроса; показывать причину, а не «что-то пошло не так».
11. **Кэшировать осознанно**: HTTP-заголовки плюс клиентский кэш с TTL; при `304` не перерисовывать интерфейс заново.
12. **Отменять устаревшие запросы** при смене страницы или фильтра, чтобы старые данные не перезаписали новые.
13. **Тестировать с подменой `fetch`** — как в `fetch-tests.js`: детерминированные тесты без сети и без «флаки».
14. **Не смешивать сеть и вёрстку**: слой запросов возвращает данные, рендер — отдельно.
15. **Логировать `X-Request-Id`** и ошибки — без этого инциденты не разбираются.



