/**
 * @author | ПР14 | Fetch API
 *
 * Практическая работа №14 «Работа с Fetch API».
 * Все запросы идут к публичному тестовому API JSONPlaceholder.
 * Используются только стандартные Web API: fetch, AbortController,
 * URL, URLSearchParams, FormData, Blob, Map.
 */
(function (global) {
  'use strict';

  /** Базовый адрес тестового API. */
  const API_BASE_URL = 'https://jsonplaceholder.typicode.com';

  /** Таймаут запроса по умолчанию, мс. */
  const DEFAULT_TIMEOUT_MS = 3000;

  /** Количество повторных попыток по умолчанию. */
  const RETRY_ATTEMPTS = 3;

  /** Базовая задержка перед повтором, мс (далее удваивается). */
  const RETRY_BASE_DELAY_MS = 400;

  /** Картинка для демонстрации response.blob(). */
  const IMAGE_URL = 'https://picsum.photos/200/300';

  /** Гарантированно несуществующий домен: TLD .invalid зарезервирован. */
  const NETWORK_TEST_URL = 'https://pr14-nonexistent-domain.invalid/api/data';

  /** Заголовки для JSON-запросов. */
  const JSON_HEADERS = Object.freeze({
    'Content-Type': 'application/json; charset=UTF-8',
    Accept: 'application/json',
  });

  /** Статусы, при которых повтор запроса имеет смысл. */
  const RETRYABLE_STATUSES = Object.freeze([408, 425, 429, 500, 502, 503, 504]);

  /** Активный AbortController для демонстрации отмены. */
  let activeAbortController = null;

  /** Последний созданный objectURL — чтобы освобождать память. */
  let lastObjectUrl = null;

  /** Демонстрационный кэш для блока реальных сценариев (TTL 10 секунд). */
  const demoCache = createFetchCache(10000);

  /* =========================================================
     ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
     ========================================================= */

  /**
   * Текущее время в миллисекундах (для замера длительности запросов).
   * @returns {number}
   */
  function safeNow() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  /**
   * Форматирует длительность в человекочитаемый вид.
   * @param {number} ms длительность в миллисекундах
   * @returns {string}
   */
  function formatDuration(ms) {
    return `${Math.max(0, Math.round(ms))} мс`;
  }

  /**
   * Экранирует спецсимволы HTML, чтобы данные из API не ломали разметку.
   * @param {unknown} value любое значение
   * @returns {string} безопасная строка
   */
  function escapeHtml(value) {
    const replacements = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return String(value === undefined || value === null ? '' : value)
      .replace(/[&<>"']/g, (char) => replacements[char]);
  }

  /**
   * Находит элемент по id и не падает вне браузера (например, в тестах Node).
   * @param {string} id идентификатор элемента
   * @returns {HTMLElement|null}
   */
  function getEl(id) {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
      return null;
    }
    return document.getElementById(id);
  }

  /**
   * Приводит цель вывода к DOM-элементу.
   * @param {string|HTMLElement|null} target id или сам элемент
   * @returns {HTMLElement|null}
   */
  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? getEl(target) : target;
  }

  /**
   * Выводит HTML в блок результата, сбрасывая прошлые состояния.
   * @param {string|HTMLElement} target id блока или элемент
   * @param {string} html безопасная разметка
   * @returns {void}
   */
  function render(target, html) {
    const element = resolveEl(target);
    if (!element) return;
    element.classList.remove('is-loading', 'is-error', 'is-success');
    element.innerHTML = html;
  }

  /**
   * Показывает служебное сообщение (загрузка / успех / ошибка).
   * @param {string|HTMLElement} target блок вывода
   * @param {string} message текст сообщения
   * @param {'is-loading'|'is-error'|'is-success'} state состояние
   * @returns {void}
   */
  function renderMessage(target, message, state = 'is-loading') {
    const element = resolveEl(target);
    if (!element) return;
    element.classList.remove('is-loading', 'is-error', 'is-success');
    element.classList.add(state);
    element.innerHTML = `<p class="output-message">${escapeHtml(message)}</p>`;
  }

  /**
   * Показывает ошибку с пояснением её типа.
   * @param {string|HTMLElement} target блок вывода
   * @param {string} title заголовок ошибки
   * @param {Error} error исходная ошибка
   * @returns {void}
   */
  function renderError(target, title, error) {
    const element = resolveEl(target);
    if (!element) return;
    const info = describeError(error);
    element.classList.remove('is-loading', 'is-error', 'is-success');
    element.classList.add('is-error');
    element.innerHTML = `
      <div class="output-error">
        <p class="output-error__title">${escapeHtml(title)}</p>
        <p class="output-error__text">${escapeHtml(info.message)}</p>
        <p class="output-error__hint">${escapeHtml(info.hint)}</p>
      </div>`;
  }

  /**
   * Переключает кнопку в состояние загрузки.
   * @param {string} buttonId id кнопки
   * @param {boolean} isLoading идёт ли запрос
   * @returns {void}
   */
  function setLoading(buttonId, isLoading) {
    const button = getEl(buttonId);
    if (!button) return;
    button.disabled = Boolean(isLoading);
    button.classList.toggle('is-busy', Boolean(isLoading));
  }

  /**
   * Промис-пауза.
   * @param {number} ms миллисекунды
   * @returns {Promise<void>}
   */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Собирает URL с query-параметрами через URLSearchParams.
   * @param {string} baseUrl базовый адрес
   * @param {Record<string, string|number|boolean|null|undefined>} params параметры
   * @returns {string} готовый URL
   */
  function buildQueryUrl(baseUrl, params = {}) {
    const url = new URL(baseUrl);
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      url.searchParams.set(key, String(value));
    });
    return url.toString();
  }

  /**
   * Готовит опции fetch для JSON-запроса.
   * @param {unknown} data тело запроса
   * @param {string} method HTTP-метод
   * @returns {RequestInit}
   */
  function buildJsonOptions(data, method = 'POST') {
    return {
      method,
      headers: { ...JSON_HEADERS },
      body: JSON.stringify(data),
    };
  }

  /**
   * Готовит опции fetch для FormData.
   * Content-Type НЕ задаём: браузер сам добавит boundary.
   * @param {FormData} formData данные формы
   * @param {string} method HTTP-метод
   * @returns {RequestInit}
   */
  function buildFormDataOptions(formData, method = 'POST') {
    return { method, body: formData };
  }

  /**
   * Читает тело ответа, учитывая Content-Type.
   * Если сервер прислал не-JSON, возвращает текст, а не падает.
   * @param {Response} response ответ fetch
   * @returns {Promise<{format: 'json'|'text', data: unknown}>}
   */
  async function parseResponseBody(response) {
    const headers = response && response.headers;
    const contentType = headers && typeof headers.get === 'function'
      ? headers.get('content-type') || ''
      : '';

    if (contentType.includes('json')) {
      try {
        return { format: 'json', data: await response.json() };
      } catch (error) {
        return { format: 'text', data: 'Не удалось разобрать JSON-ответ' };
      }
    }

    try {
      return { format: 'text', data: await response.text() };
    } catch (error) {
      return { format: 'text', data: '' };
    }
  }

  /**
   * Проверяет статус ответа и бросает HttpError, если он не 2xx.
   * Напоминание: fetch НЕ отклоняет промис при 404/500 — это делаем мы.
   * @param {Response} response ответ fetch
   * @returns {Promise<Response>} тот же ответ, если всё хорошо
   * @throws {Error} ошибка с name = 'HttpError'
   */
  async function ensureOk(response) {
    if (response && response.ok) return response;

    const status = response ? Number(response.status) || 0 : 0;
    const statusText = response && response.statusText ? String(response.statusText) : '';
    const error = new Error(`HTTP ${status}${statusText ? ` ${statusText}` : ''}`);
    error.name = 'HttpError';
    error.status = status;
    error.statusText = statusText;
    throw error;
  }

  /**
   * Возвращает человекочитаемое описание HTTP-статуса.
   * @param {number} status код ответа
   * @returns {{ok: boolean, label: string, hint: string}}
   */
  function describeHttpStatus(status) {
    if (status >= 200 && status < 300) {
      return { ok: true, label: 'Успех', hint: 'Ответ содержит данные.' };
    }
    if (status === 301 || status === 302) {
      return { ok: false, label: 'Перенаправление', hint: 'fetch следует редиректам автоматически.' };
    }
    if (status === 400) {
      return { ok: false, label: 'Некорректный запрос', hint: 'Проверьте параметры и тело запроса.' };
    }
    if (status === 401) {
      return { ok: false, label: 'Не авторизован', hint: 'Проверьте токен или логин/пароль.' };
    }
    if (status === 403) {
      return { ok: false, label: 'Доступ запрещён', hint: 'Токен валиден, но прав недостаточно.' };
    }
    if (status === 404) {
      return { ok: false, label: 'Не найдено', hint: 'Такого ресурса нет на сервере.' };
    }
    if (status === 409) {
      return { ok: false, label: 'Конфликт', hint: 'Данные уже изменились на сервере.' };
    }
    if (status === 429) {
      return { ok: false, label: 'Слишком много запросов', hint: 'Нужен backoff и повторная попытка.' };
    }
    if (status >= 500) {
      return { ok: false, label: 'Ошибка сервера', hint: 'Сервер не обработал запрос — можно повторить.' };
    }
    return { ok: false, label: 'Неизвестный статус', hint: '' };
  }

  /**
   * Объясняет ошибку простым языком.
   * @param {Error} error ошибка
   * @returns {{type: string, message: string, hint: string}}
   */
  function describeError(error) {
    if (!error) {
      return { type: 'unknown', message: 'Неизвестная ошибка', hint: '' };
    }
    if (error.name === 'AbortError') {
      return {
        type: 'abort',
        message: 'Запрос отменён через AbortController',
        hint: 'Отмена — не сбой сети: запрос прерван намеренно, данные не получены.',
      };
    }
    if (error.name === 'TimeoutError') {
      return {
        type: 'timeout',
        message: error.message || 'Превышен таймаут запроса',
        hint: 'Мы сами оборвали запрос по таймеру — сервер просто не ответил вовремя.',
      };
    }
    if (error.name === 'HttpError') {
      const info = describeHttpStatus(error.status);
      return {
        type: 'http',
        message: `HTTP-ошибка: ${error.status} ${error.statusText || ''}`.trim(),
        hint: `${info.label}. ${info.hint}`.trim(),
      };
    }
    if (error.name === 'TypeError') {
      return {
        type: 'network',
        message: 'Сетевая ошибка: сервер недоступен, домен не существует или запрос заблокирован CORS',
        hint: 'Только сбой сети отклоняет промис fetch — HTTP-статусы ошибкой не считаются.',
      };
    }
    return {
      type: 'unknown',
      message: error.message || String(error),
      hint: 'Подробности смотрите в консоли разработчика.',
    };
  }

  /**
   * Разметка карточки пользователя.
   * @param {{name?: string, email?: string, phone?: string, address?: {city?: string}}} user пользователь
   * @returns {string} HTML
   */
  function formatUserCard(user) {
    const safeUser = user || {};
    const city = safeUser.address && safeUser.address.city ? safeUser.address.city : '—';
    return `
      <article class="user-card">
        <h3 class="user-card__name">${escapeHtml(safeUser.name)}</h3>
        <p class="user-card__row">
          <span class="user-card__label">Email</span>
          <a href="mailto:${escapeHtml(safeUser.email)}">${escapeHtml(safeUser.email)}</a>
        </p>
        <p class="user-card__row">
          <span class="user-card__label">Телефон</span>
          <span>${escapeHtml(safeUser.phone)}</span>
        </p>
        <p class="user-card__row">
          <span class="user-card__label">Город</span>
          <span>${escapeHtml(city)}</span>
        </p>
      </article>`;
  }

  /**
   * Разметка карточки поста.
   * @param {{id?: number, userId?: number, title?: string, body?: string}} post пост
   * @returns {string} HTML
   */
  function formatPostCard(post) {
    const safePost = post || {};
    return `
      <article class="user-card">
        <h3 class="user-card__name">${escapeHtml(safePost.title)}</h3>
        <p class="user-card__row">
          <span class="user-card__label">ID ${escapeHtml(safePost.id)} · автор ${escapeHtml(safePost.userId)}</span>
          <span>${escapeHtml(safePost.body)}</span>
        </p>
      </article>`;
  }

  /**
   * Собирает строку Basic Auth.
   * @param {string} login логин
   * @param {string} password пароль
   * @returns {string} значение заголовка Authorization
   */
  function toBasicAuth(login, password) {
    const raw = `${login}:${password}`;
    try {
      return `Basic ${btoa(raw)}`;
    } catch (error) {
      return 'Basic <не удалось закодировать>';
    }
  }

  /* =========================================================
     ЗАДАНИЕ 1. БАЗОВЫЕ GET-ЗАПРОСЫ
     ========================================================= */

  /**
   * 1.1. Простой GET-запрос к /posts/1.
   * @returns {Promise<object|string|null>} пост, текст ответа или null при ошибке
   */
  async function fetchGetRequest() {
    const startedAt = safeNow();
    renderMessage('get-output', 'Выполняется GET-запрос к /posts/1…');
    setLoading('fetch-get', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/1`);
      await ensureOk(response);
      const parsed = await parseResponseBody(response);
      const duration = formatDuration(safeNow() - startedAt);

      if (parsed.format === 'json') {
        render('get-output', `
          <div class="result-block">
            <p class="result-caption">GET ${escapeHtml(response.url)} · статус ${response.status} · ${duration}</p>
            ${formatPostCard(parsed.data)}
            <details class="result-details">
              <summary>Показать JSON ответа</summary>
              <pre class="output-pre">${escapeHtml(JSON.stringify(parsed.data, null, 2))}</pre>
            </details>
          </div>`);
        return parsed.data;
      }

      render('get-output', `
        <div class="result-block">
          <p class="result-caption">Сервер вернул не-JSON · статус ${response.status} · ${duration}</p>
          <pre class="output-pre">${escapeHtml(parsed.data)}</pre>
        </div>`);
      return parsed.data;
    } catch (error) {
      renderError('get-output', 'GET-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-get', false);
    }
  }

  /**
   * 1.2. GET-запрос списка пользователей и вывод карточек.
   * @returns {Promise<object[]|null>} массив пользователей или null
   */
  async function fetchJsonData() {
    renderMessage('get-output', 'Загружаем пользователей…');
    setLoading('fetch-json', true);

    try {
      const response = await fetch(`${API_BASE_URL}/users`);
      await ensureOk(response);
      const users = await response.json();

      if (!Array.isArray(users)) {
        throw new Error('Ожидался массив пользователей');
      }

      const container = getEl('get-data');
      if (container) {
        container.innerHTML = users.map((user) => formatUserCard(user)).join('');
      }

      render('get-output', `
        <div class="result-block">
          <p class="result-caption">GET /users · статус ${response.status} · получено ${users.length} пользователей</p>
          <p class="output__hint">Карточки с именем, email и телефоном — ниже.</p>
        </div>`);

      return users;
    } catch (error) {
      renderError('get-output', 'Не удалось загрузить пользователей', error);
      return null;
    } finally {
      setLoading('fetch-json', false);
    }
  }

  /**
   * 1.3. Демонстрация разницы HTTP- и сетевой ошибки.
   * HTTP 404 промис НЕ отклоняет, а несуществующий домен — отклоняет.
   * @returns {Promise<{http: string, network: string}>} описания обеих ситуаций
   */
  async function fetchWithError() {
    setLoading('fetch-error', true);
    renderMessage('get-output', 'Проверяем HTTP-ошибку и сетевую ошибку…');

    const result = { http: '', network: '' };

    try {
      const response = await fetch(`${API_BASE_URL}/posts/999999`);
      if (response.ok) {
        result.http = `Неожиданно: сервер вернул ${response.status} вместо ошибки.`;
      } else {
        const info = describeHttpStatus(response.status);
        result.http = `HTTP-ошибка: статус ${response.status} (${info.label}). Промис НЕ отклонён, response.ok === false — ошибку обрабатываем вручную.`;
      }
    } catch (error) {
      result.http = `Запрос не дошёл до сервера: ${describeError(error).message}`;
    }

    try {
      await fetch(NETWORK_TEST_URL);
      result.network = 'Неожиданно: запрос к несуществующему домену завершился успехом.';
    } catch (error) {
      result.network = `Сетевая ошибка: ${error.name}: ${error.message}. Промис отклонён — это TypeError, а не HTTP-статус.`;
    }

    render('get-output', `
      <div class="result-block">
        <p class="result-caption">Сравнение типов ошибок</p>
        <ul class="result-list">
          <li><strong>HTTP:</strong> ${escapeHtml(result.http)}</li>
          <li><strong>Сеть:</strong> ${escapeHtml(result.network)}</li>
        </ul>
        <p class="output-note">Вывод: fetch отклоняет промис только при сбое сети или отмене.
        Ответы 4xx/5xx нужно проверять через response.ok и обрабатывать самостоятельно.</p>
      </div>`);

    setLoading('fetch-error', false);
    return result;
  }

  /**
   * 1.4. Навешивает обработчики на кнопки блока GET.
   * @returns {void}
   */
  function setupGetRequests() {
    bindAsyncClick('fetch-get', fetchGetRequest);
    bindAsyncClick('fetch-json', fetchJsonData);
    bindAsyncClick('fetch-error', fetchWithError);
  }

  /* =========================================================
     ЗАДАНИЕ 2. POST, PUT, PATCH, DELETE
     ========================================================= */

  /**
   * 2.1. POST: создание поста с JSON-телом.
   * @returns {Promise<object|null>} созданный пост или null
   */
  async function fetchPostRequest() {
    const payload = {
      title: 'Практическая работа №14',
      body: 'POST-запрос через Fetch API выполнен Губайдуллиной Ранией',
      userId: 1,
    };

    renderMessage('crud-output', 'Отправляем POST /posts…');
    setLoading('fetch-post', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts`, buildJsonOptions(payload, 'POST'));
      await ensureOk(response);
      const created = await response.json();

      render('crud-output', `
        <div class="result-block">
          <p class="result-caption">POST /posts · статус ${response.status} (ожидается 201) · Content-Type: application/json</p>
          ${formatPostCard(created)}
          <details class="result-details">
            <summary>Что отправили и что получили</summary>
            <pre class="output-pre">${escapeHtml(JSON.stringify({ sent: payload, received: created }, null, 2))}</pre>
          </details>
          <p class="output-note">JSONPlaceholder не сохраняет данные по-настоящему: он возвращает объект с новым id (101).</p>
        </div>`);

      return created;
    } catch (error) {
      renderError('crud-output', 'POST-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-post', false);
    }
  }

  /**
   * 2.2. PUT: полное обновление поста (все поля заменяются).
   * @returns {Promise<object|null>} обновлённый пост или null
   */
  async function fetchPutRequest() {
    const payload = {
      id: 1,
      title: 'Полное обновление через PUT',
      body: 'PUT заменяет объект целиком: поля, которых нет в теле, теряются.',
      userId: 1,
    };

    renderMessage('crud-output', 'Отправляем PUT /posts/1…');
    setLoading('fetch-put', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/1`, buildJsonOptions(payload, 'PUT'));
      await ensureOk(response);
      const updated = await response.json();

      render('crud-output', `
        <div class="result-block">
          <p class="result-caption">PUT /posts/1 · статус ${response.status} · полная замена объекта</p>
          ${formatPostCard(updated)}
          <p class="output-note">PUT присылает объект целиком. Если не передать поле — сервер посчитает,
          что его нужно удалить (в отличие от PATCH).</p>
        </div>`);

      return updated;
    } catch (error) {
      renderError('crud-output', 'PUT-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-put', false);
    }
  }

  /**
   * 2.3. PATCH: частичное обновление — меняем только заголовок.
   * @returns {Promise<object|null>} обновлённый пост или null
   */
  async function fetchPatchRequest() {
    const payload = { title: 'Частичное обновление через PATCH' };

    renderMessage('crud-output', 'Отправляем PATCH /posts/1…');
    setLoading('fetch-patch', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/1`, buildJsonOptions(payload, 'PATCH'));
      await ensureOk(response);
      const patched = await response.json();

      render('crud-output', `
        <div class="result-block">
          <p class="result-caption">PATCH /posts/1 · статус ${response.status} · изменено только поле title</p>
          ${formatPostCard(patched)}
          <table class="data-table">
            <thead><tr><th>Метод</th><th>Что передаём</th><th>Поведение</th></tr></thead>
            <tbody>
              <tr><td>PUT</td><td>весь объект</td><td>полная замена, отсутствующие поля удаляются</td></tr>
              <tr><td>PATCH</td><td>только изменения</td><td>остальные поля сохраняются</td></tr>
            </tbody>
          </table>
        </div>`);

      return patched;
    } catch (error) {
      renderError('crud-output', 'PATCH-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-patch', false);
    }
  }

  /**
   * 2.4. DELETE: удаление поста с проверкой статуса.
   * @returns {Promise<boolean>} true, если сервер подтвердил удаление
   */
  async function fetchDeleteRequest() {
    renderMessage('crud-output', 'Отправляем DELETE /posts/1…');
    setLoading('fetch-delete', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/1`, { method: 'DELETE' });
      await ensureOk(response);

      const isDeleted = response.status === 200 || response.status === 204;
      if (!isDeleted) {
        throw new Error(`Неожиданный статус удаления: ${response.status}`);
      }

      render('crud-output', `
        <div class="result-block">
          <p class="result-caption">DELETE /posts/1 · статус ${response.status} ${response.statusText || ''}</p>
          <p class="output-message">Пост успешно удалён. Тело ответа обычно пустое — важен именно статус.</p>
          <p class="output-note">JSONPlaceholder отвечает {} и не удаляет данные физически: это имитация REST API.</p>
        </div>`);

      return true;
    } catch (error) {
      renderError('crud-output', 'DELETE-запрос не выполнен', error);
      return false;
    } finally {
      setLoading('fetch-delete', false);
    }
  }

  /**
   * 2.5. Навешивает обработчики на кнопки CRUD.
   * @returns {void}
   */
  function setupCrudRequests() {
    bindAsyncClick('fetch-post', fetchPostRequest);
    bindAsyncClick('fetch-put', fetchPutRequest);
    bindAsyncClick('fetch-patch', fetchPatchRequest);
    bindAsyncClick('fetch-delete', fetchDeleteRequest);
  }

  /* =========================================================
     ЗАДАНИЕ 3. ЗАГОЛОВКИ И ПАРАМЕТРЫ
     ========================================================= */

  /**
   * 3.1. Запрос с кастомными заголовками.
   * @returns {Promise<Response|null>} ответ или null при ошибке
   */
  async function fetchWithHeaders() {
    const customHeaders = {
      Accept: 'application/json',
      'X-Custom-Header': 'PR14-Gubaydullina',
      'X-Request-Id': typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `req-${Date.now()}`,
      Authorization: 'Bearer demo-token-pr14',
    };

    renderMessage('headers-output', 'Отправляем запрос с кастомными заголовками…');
    setLoading('fetch-headers', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts?_limit=1`, { headers: customHeaders });
      await ensureOk(response);
      const data = await response.json();

      const rows = Object.entries(customHeaders)
        .map(([name, value]) => `<tr><th>${escapeHtml(name)}</th><td>${escapeHtml(value)}</td></tr>`)
        .join('');

      render('headers-output', `
        <div class="result-block">
          <p class="result-caption">GET /posts?_limit=1 · статус ${response.status}</p>
          <table class="data-table">
            <thead><tr><th>Заголовок запроса</th><th>Значение</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p class="output-note">Кастомные заголовки видны во вкладке Network → Request Headers.
          Ответ содержит ${Array.isArray(data) ? data.length : 1} запись.</p>
        </div>`);

      return response;
    } catch (error) {
      renderError('headers-output', 'Запрос с заголовками не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-headers', false);
    }
  }

  /**
   * 3.2. Имитация авторизации: Bearer-токен и Basic Auth.
   * @param {string} token токен доступа
   * @returns {Promise<object|null>} пользователь или null
   */
  async function fetchWithAuth(token = 'pr14-demo-token') {
    const bearer = `Bearer ${token}`;
    const basic = toBasicAuth('student', 'pr14-password');

    renderMessage('headers-output', 'Проверяем авторизацию с Bearer-токеном…');
    setLoading('fetch-auth', true);

    try {
      const response = await fetch(`${API_BASE_URL}/users/2`, {
        headers: { Accept: 'application/json', Authorization: bearer },
      });

      if (response.status === 401 || response.status === 403) {
        const info = describeHttpStatus(response.status);
        render('headers-output', `
          <div class="output-error">
            <p class="output-error__title">Сервер отклонил учётные данные (${response.status})</p>
            <p class="output-error__text">${escapeHtml(info.label)}: проверьте токен или пару логин/пароль.</p>
            <p class="output-error__hint">Неверный токен — это HTTP-ошибка, а не сетевая: fetch её не бросит сам.</p>
          </div>`);
        return null;
      }

      await ensureOk(response);
      const user = await response.json();

      render('headers-output', `
        <div class="result-block">
          <p class="result-caption">GET /users/2 · статус ${response.status} · авторизация принята</p>
          ${formatUserCard(user)}
          <table class="data-table">
            <thead><tr><th>Схема</th><th>Заголовок</th><th>Когда использовать</th></tr></thead>
            <tbody>
              <tr><td>Bearer</td><td>${escapeHtml(bearer)}</td><td>токены API, OAuth2 access token</td></tr>
              <tr><td>Basic</td><td>${escapeHtml(basic)}</td><td>логин и пароль в base64, только по HTTPS</td></tr>
            </tbody>
          </table>
          <p class="output-note">JSONPlaceholder не проверяет токен и отвечает 200.
          Поэтому отказ 401/403 мы обрабатываем явно — код готов к реальному API.</p>
        </div>`);

      return user;
    } catch (error) {
      renderError('headers-output', 'Запрос с авторизацией не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-auth', false);
    }
  }

  /**
   * 3.3. Параметры запроса через URLSearchParams.
   * @returns {Promise<object[]|null>} массив постов или null
   */
  async function fetchWithParams() {
    const params = { _limit: 5, _sort: 'id', _order: 'desc' };
    const url = buildQueryUrl(`${API_BASE_URL}/posts`, params);

    renderMessage('headers-output', 'Запрашиваем 5 последних постов…');
    setLoading('fetch-params', true);

    try {
      const response = await fetch(url);
      await ensureOk(response);
      const posts = await response.json();

      const ids = Array.isArray(posts) ? posts.map((post) => post.id) : [];

      render('headers-output', `
        <div class="result-block">
          <p class="result-caption">GET ${escapeHtml(url)} · статус ${response.status}</p>
          <p class="output-message">Получено постов: ${ids.length}. Порядок id: ${escapeHtml(ids.join(', '))}</p>
          <table class="data-table">
            <thead><tr><th>Параметр</th><th>Значение</th><th>Смысл</th></tr></thead>
            <tbody>
              <tr><td>_limit</td><td>5</td><td>только 5 записей</td></tr>
              <tr><td>_sort</td><td>id</td><td>сортировка по полю id</td></tr>
              <tr><td>_order</td><td>desc</td><td>по убыванию</td></tr>
            </tbody>
          </table>
          <p class="output-note">Второй способ — собрать строку вручную:
          ${escapeHtml(`${API_BASE_URL}/posts?_limit=5&_sort=id&_order=desc`)}.
          URLSearchParams сам кодирует спецсимволы и пробелы.</p>
        </div>`);

      return posts;
    } catch (error) {
      renderError('headers-output', 'Запрос с параметрами не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-params', false);
    }
  }

  /**
   * Обёртка fetch с таймаутом через AbortController.
   * @param {string} url адрес
   * @param {RequestInit} options опции fetch
   * @param {number} timeoutMs таймаут в миллисекундах
   * @returns {Promise<Response>}
   * @throws {Error} TimeoutError, если сработал таймер
   */
  async function fetchWithSignalTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController();
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (error) {
      if (timedOut) {
        const timeoutError = new Error(`Превышен таймаут ${timeoutMs} мс`);
        timeoutError.name = 'TimeoutError';
        timeoutError.cause = error;
        throw timeoutError;
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * 3.4. Запрос с таймаутом 3 секунды.
   * @param {string} url адрес
   * @param {number} timeoutMs таймаут
   * @returns {Promise<object|null>} данные или null
   */
  async function fetchWithTimeout(
    url = `${API_BASE_URL}/posts?_limit=10`,
    timeoutMs = DEFAULT_TIMEOUT_MS
  ) {
    const startedAt = safeNow();
    renderMessage('headers-output', `Запрос с таймаутом ${timeoutMs} мс…`);
    setLoading('fetch-timeout', true);

    try {
      const response = await fetchWithSignalTimeout(url, {}, timeoutMs);
      await ensureOk(response);
      const data = await response.json();
      const duration = formatDuration(safeNow() - startedAt);

      render('headers-output', `
        <div class="result-block">
          <p class="result-caption">Запрос уложился в таймаут · ${duration} · статус ${response.status}</p>
          <p class="output-message">Данные получены: ${Array.isArray(data) ? data.length : 1} записей.</p>
          <p class="output-note">Таймаут (TimeoutError) и ручная отмена (AbortError) — разные ситуации.
          Таймаут ставит наш таймер, отмену инициирует пользователь. Оба сценария используют AbortController.</p>
        </div>`);

      return data;
    } catch (error) {
      if (error.name === 'TimeoutError') {
        render('headers-output', `
          <div class="output-error">
            <p class="output-error__title">Сервер не ответил за ${timeoutMs} мс</p>
            <p class="output-error__text">Запрос прерван через AbortController.</p>
            <p class="output-error__hint">Это не сетевая ошибка: мы сами оборвали ожидание.</p>
          </div>`);
      } else {
        renderError('headers-output', 'Запрос с таймаутом не выполнен', error);
      }
      return null;
    } finally {
      setLoading('fetch-timeout', false);
    }
  }

  /**
   * 3.5. Навешивает обработчики на кнопки заголовков и параметров.
   * @returns {void}
   */
  function setupHeadersAndParams() {
    bindAsyncClick('fetch-headers', fetchWithHeaders);
    bindAsyncClick('fetch-auth', () => fetchWithAuth());
    bindAsyncClick('fetch-params', fetchWithParams);
    bindAsyncClick('fetch-timeout', () => fetchWithTimeout());
  }

  /* =========================================================
     ЗАДАНИЕ 4. ОБРАБОТКА ОТВЕТОВ
     ========================================================= */

  /**
   * 4.1. Проверка response.ok на разных статусах.
   * @returns {Promise<Array<{url: string, status: number|string, ok: boolean, label: string}>>}
   */
  async function fetchAndCheckStatus() {
    renderMessage('response-output', 'Проверяем статусы трёх запросов…');
    setLoading('fetch-status', true);

    const checks = [
      { url: `${API_BASE_URL}/posts/1`, note: 'существующий ресурс' },
      { url: `${API_BASE_URL}/posts/999999`, note: 'несуществующий ресурс' },
      { url: `${API_BASE_URL}/users/1`, note: 'второй существующий ресурс' },
    ];

    const results = [];

    try {
      for (const check of checks) {
        try {
          const response = await fetch(check.url);
          const info = describeHttpStatus(response.status);
          results.push({
            url: check.url,
            note: check.note,
            status: response.status,
            ok: response.ok,
            label: `${info.label} — ${info.hint}`,
          });
        } catch (error) {
          results.push({
            url: check.url,
            note: check.note,
            status: '—',
            ok: false,
            label: describeError(error).message,
          });
        }
      }

      const rows = results.map((item) => `
        <tr>
          <td>${escapeHtml(item.url.replace(API_BASE_URL, ''))}</td>
          <td>${escapeHtml(item.status)}</td>
          <td><span class="status-pill ${item.ok ? 'status-pill--ok' : 'status-pill--fail'}">${item.ok ? 'ok' : 'ошибка'}</span></td>
          <td>${escapeHtml(item.label)}</td>
        </tr>`).join('');

      render('response-output', `
        <div class="result-block">
          <p class="result-caption">Проверка response.ok</p>
          <table class="data-table">
            <thead><tr><th>Путь</th><th>Статус</th><th>ok</th><th>Расшифровка</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p class="output-note">Правило: после fetch всегда проверяем response.ok.
          Только диапазон 200–299 считается успехом.</p>
        </div>`);

      return results;
    } catch (error) {
      renderError('response-output', 'Не удалось проверить статусы', error);
      return [];
    } finally {
      setLoading('fetch-status', false);
    }
  }

  /**
   * 4.2. Чтение заголовков ответа.
   * @returns {Promise<Array<{name: string, value: string}>|null>} список заголовков
   */
  async function fetchAndReadHeaders() {
    renderMessage('response-output', 'Читаем заголовки ответа…');
    setLoading('fetch-read-headers', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/1`);
      await ensureOk(response);

      const headers = [];
      if (response.headers && typeof response.headers.forEach === 'function') {
        response.headers.forEach((value, name) => {
          headers.push({ name, value });
        });
      }

      const important = ['content-type', 'content-length', 'date', 'cache-control', 'server'];
      const rows = headers.map((header) => `
        <tr>
          <th>${escapeHtml(header.name)}</th>
          <td>${escapeHtml(header.value)}</td>
          <td>${important.includes(header.name.toLowerCase()) ? '★' : ''}</td>
        </tr>`).join('');

      render('response-output', `
        <div class="result-block">
          <p class="result-caption">GET /posts/1 · статус ${response.status} · заголовков: ${headers.length}</p>
          <table class="data-table">
            <thead><tr><th>Заголовок</th><th>Значение</th><th>Важный</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="3">Заголовки недоступны</td></tr>'}</tbody>
          </table>
          <p class="output-note">Content-Type подсказывает формат тела, Content-Length — размер,
          Date — время ответа. Часть заголовков браузер скрывает по CORS, если сервер не разрешил их чтение.</p>
        </div>`);

      return headers;
    } catch (error) {
      renderError('response-output', 'Не удалось прочитать заголовки', error);
      return null;
    } finally {
      setLoading('fetch-read-headers', false);
    }
  }

  /**
   * 4.3. Загрузка изображения как Blob и показ через objectURL.
   * @returns {Promise<Blob|null>} изображение или null
   */
  async function fetchBlobData() {
    renderMessage('response-output', 'Загружаем изображение как Blob…');
    setLoading('fetch-blob', true);

    try {
      const response = await fetch(IMAGE_URL);
      await ensureOk(response);
      const blob = await response.blob();

      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        throw new Error('URL.createObjectURL недоступен в этом окружении');
      }

      if (lastObjectUrl) {
        URL.revokeObjectURL(lastObjectUrl);
      }
      const objectUrl = URL.createObjectURL(blob);
      lastObjectUrl = objectUrl;

      render('response-output', `
        <figure class="image-result">
          <img class="image-result__img" src="${escapeHtml(objectUrl)}" alt="Изображение 200×300 с picsum.photos" width="200" height="300">
          <figcaption class="image-result__caption">
            response.blob(): ${escapeHtml(blob.type || 'тип неизвестен')}, ${(blob.size / 1024).toFixed(1)} КБ<br>
            <span class="output__hint">objectURL: ${escapeHtml(objectUrl)}</span>
          </figcaption>
        </figure>`);

      return blob;
    } catch (error) {
      render('response-output', `
        <div class="output-error">
          <p class="output-error__title">Blob загрузить не удалось</p>
          <p class="output-error__text">${escapeHtml(describeError(error).message)}</p>
          <p class="output-error__hint">Показываем изображение напрямую через &lt;img&gt; — без response.blob().</p>
          <img class="image-result__img" src="${IMAGE_URL}" alt="Изображение с picsum.photos" width="200" height="300">
        </div>`);
      return null;
    } finally {
      setLoading('fetch-blob', false);
    }
  }

  /**
   * 4.4. Отправка FormData и сравнение с JSON.
   * @returns {Promise<object|null>} ответ сервера или null
   */
  async function fetchWithFormData() {
    renderMessage('response-output', 'Отправляем FormData…');
    setLoading('fetch-formdata', true);

    try {
      const formData = new FormData();
      formData.append('student', 'Губайдуллина Рания');
      formData.append('task', 'ПР14');
      formData.append('comment', 'Отправка формы через Fetch API');

      const response = await fetch(
        `${API_BASE_URL}/posts`,
        buildFormDataOptions(formData, 'POST')
      );
      await ensureOk(response);
      const parsed = await parseResponseBody(response);

      const formEntries = Array.from(formData.entries())
        .map(([key, value]) => `<tr><td>${escapeHtml(key)}</td><td>${escapeHtml(String(value))}</td></tr>`)
        .join('');

      render('response-output', `
        <div class="result-block">
          <p class="result-caption">POST /posts · статус ${response.status} · тело: multipart/form-data</p>
          <table class="data-table">
            <thead><tr><th>Поле формы</th><th>Значение</th></tr></thead>
            <tbody>${formEntries}</tbody>
          </table>
          <table class="data-table">
            <thead><tr><th>Формат</th><th>Content-Type</th><th>Кто задаёт</th></tr></thead>
            <tbody>
              <tr><td>JSON</td><td>application/json</td><td>разработчик вручную</td></tr>
              <tr><td>FormData</td><td>multipart/form-data; boundary=…</td><td>браузер автоматически</td></tr>
            </tbody>
          </table>
          <p class="output-note">Главная ошибка новичка — вручную выставить Content-Type для FormData.
          Тогда пропадёт boundary и сервер не разберёт тело. Просто передайте объект FormData в body.</p>
          <details class="result-details">
            <summary>Ответ сервера</summary>
            <pre class="output-pre">${escapeHtml(JSON.stringify(parsed.data, null, 2))}</pre>
          </details>
        </div>`);

      return parsed.data;
    } catch (error) {
      renderError('response-output', 'FormData-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-formdata', false);
    }
  }

  /**
   * 4.5. Навешивает обработчики на кнопки обработки ответов.
   * @returns {void}
   */
  function setupResponseHandling() {
    bindAsyncClick('fetch-status', fetchAndCheckStatus);
    bindAsyncClick('fetch-read-headers', fetchAndReadHeaders);
    bindAsyncClick('fetch-blob', fetchBlobData);
    bindAsyncClick('fetch-formdata', fetchWithFormData);
  }

  /* =========================================================
     ЗАДАНИЕ 5. ОБРАБОТКА ОШИБОК
     ========================================================= */

  /**
   * 5.1. Сетевая ошибка: запрос к несуществующему домену.
   * @returns {Promise<{name: string, message: string}|null>} описание ошибки
   */
  async function fetchNetworkError() {
    renderMessage('error-output', 'Пробуем достучаться до несуществующего домена…');
    setLoading('fetch-network-error', true);

    try {
      await fetch(NETWORK_TEST_URL);
      render('error-output', `
        <p class="output-message">Неожиданно: запрос удался. Проверьте подключение и адрес.</p>`);
      return null;
    } catch (error) {
      const info = describeError(error);
      render('error-output', `
        <div class="output-error">
          <p class="output-error__title">Сетевая ошибка перехвачена</p>
          <p class="output-error__text">${escapeHtml(error.name)}: ${escapeHtml(error.message)}</p>
          <p class="output-error__hint">${escapeHtml(info.hint)}</p>
        </div>
        <p class="output-note">Домен в зоне .invalid не существует, поэтому браузер даже не получит HTTP-статус.
        Такую ситуацию нужно показывать пользователю как «нет связи», а не как ошибку сервера.</p>`);
      return { name: error.name, message: error.message };
    } finally {
      setLoading('fetch-network-error', false);
    }
  }

  /**
   * 5.2. HTTP-ошибка: 404 и обработка 500 по общему правилу.
   * @returns {Promise<{status: number}|null>} информация о статусе
   */
  async function fetchHttpError() {
    renderMessage('error-output', 'Запрашиваем несуществующий пост…');
    setLoading('fetch-http-error', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/999999`);

      if (response.status === 404) {
        const info = describeHttpStatus(404);
        render('error-output', `
          <div class="output-error">
            <p class="output-error__title">HTTP 404 — ресурс не найден</p>
            <p class="output-error__text">Сервер ответил, но такого поста нет.</p>
            <p class="output-error__hint">${escapeHtml(info.hint)} Обратите внимание: промис fetch был успешно выполнен.</p>
          </div>
          <p class="output-note">Для 500 действует то же правило: проверяем response.ok,
          показываем понятное сообщение и, при необходимости, повторяем запрос с задержкой.</p>`);
        return { status: response.status };
      }

      await ensureOk(response);
      render('error-output', `<p class="output-message">Статус ${response.status}: ошибки нет.</p>`);
      return { status: response.status };
    } catch (error) {
      renderError('error-output', 'HTTP-запрос не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-http-error', false);
    }
  }

  /**
   * 5.3. Отменяемый запрос: AbortController + кнопка «Отменить запрос».
   * @returns {Promise<object|null>} данные или null
   */
  async function fetchWithAbort() {
    if (activeAbortController) {
      renderMessage('error-output', 'Предыдущий запрос ещё выполняется. Дождитесь его или нажмите «Отменить запрос».');
      return null;
    }

    const controller = new AbortController();
    activeAbortController = controller;

    renderMessage('error-output', 'Запрос выполняется. Нажмите «Отменить запрос», чтобы прервать его.');
    setLoading('fetch-abort', true);

    try {
      const response = await fetch(`${API_BASE_URL}/posts?_limit=20`, { signal: controller.signal });
      await ensureOk(response);
      const data = await response.json();

      render('error-output', `
        <div class="result-block">
          <p class="result-caption">Запрос завершён до отмены · статус ${response.status}</p>
          <p class="output-message">Получено постов: ${Array.isArray(data) ? data.length : 1}.</p>
          <p class="output-note">Если нажать «Отменить запрос» во время выполнения, fetch отклонит промис
          с ошибкой AbortError. Отмена не считается сбоем сети.</p>
        </div>`);

      return data;
    } catch (error) {
      if (error.name === 'AbortError') {
        render('error-output', `
          <div class="output-error">
            <p class="output-error__title">Запрос отменён</p>
            <p class="output-error__text">Сработал controller.abort(): промис отклонён с AbortError.</p>
            <p class="output-error__hint">Данные не получены, но это ожидаемое поведение — ошибку показываем мягко.</p>
          </div>`);
      } else {
        renderError('error-output', 'Запрос не выполнен', error);
      }
      return null;
    } finally {
      activeAbortController = null;
      setLoading('fetch-abort', false);
    }
  }

  /**
   * Прерывает активный запрос, созданный в fetchWithAbort.
   * @returns {boolean} true, если было что отменять
   */
  function cancelActiveRequest() {
    if (!activeAbortController) return false;
    activeAbortController.abort();
    return true;
  }

  /**
   * 5.4. Повторные попытки с экспоненциальной задержкой.
   * Повторяем только сетевые сбои и статусы из RETRYABLE_STATUSES.
   * @param {string} url адрес
   * @param {RequestInit & {retryBaseDelay?: number, retryOnStatus?: number[]}} options опции fetch
   * @param {number} retries количество повторов после первой попытки
   * @returns {Promise<{response: Response, attempts: number}>}
   * @throws {Error} последняя ошибка, если все попытки провалились
   */
  async function fetchWithRetry(url, options = {}, retries = RETRY_ATTEMPTS) {
    const {
      retryBaseDelay = RETRY_BASE_DELAY_MS,
      retryOnStatus = RETRYABLE_STATUSES,
      ...fetchOptions
    } = options;

    const totalAttempts = Math.max(1, Math.floor(Number(retries) || 0) + 1);
    let lastError = null;

    for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
      try {
        const response = await fetch(url, fetchOptions);
        await ensureOk(response);
        return { response, attempts: attempt };
      } catch (error) {
        lastError = error;

        const isNetworkError = error.name === 'TypeError';
        const isRetryableStatus = error.name === 'HttpError'
          && Array.isArray(retryOnStatus)
          && retryOnStatus.includes(error.status);

        if (!isNetworkError && !isRetryableStatus) break;
        if (attempt === totalAttempts) break;

        const delay = retryBaseDelay * 2 ** (attempt - 1);
        await sleep(delay);
      }
    }

    throw lastError || new Error('Запрос не выполнен');
  }

  /**
   * Демонстрация retry в интерфейсе.
   * @returns {Promise<object|null>} данные первого поста или null
   */
  async function runRetryDemo() {
    renderMessage('error-output', 'Выполняем запрос с автоматическими повторами…');
    setLoading('fetch-retry', true);

    try {
      const { response, attempts } = await fetchWithRetry(`${API_BASE_URL}/posts/1`, {}, 2);
      const data = await response.json();

      render('error-output', `
        <div class="result-block">
          <p class="result-caption">Успех с попытки №${attempts} · статус ${response.status}</p>
          ${formatPostCard(data)}
          <p class="output-note">Стратегия: до 3 попыток, задержка 400 мс → 800 мс → 1600 мс (экспоненциально).
          Повторяем только сетевые ошибки и статусы 408/429/5xx, а 404 повторять бессмысленно.</p>
        </div>`);

      return data;
    } catch (error) {
      renderError('error-output', 'Все попытки исчерпаны', error);
      return null;
    } finally {
      setLoading('fetch-retry', false);
    }
  }

  /**
   * 5.5. Навешивает обработчики на кнопки обработки ошибок.
   * @returns {void}
   */
  function setupErrorHandling() {
    bindAsyncClick('fetch-network-error', fetchNetworkError);
    bindAsyncClick('fetch-http-error', fetchHttpError);
    bindAsyncClick('fetch-abort', fetchWithAbort);
    bindAsyncClick('fetch-retry', runRetryDemo);

    const cancelButton = getEl('fetch-cancel');
    if (cancelButton) {
      cancelButton.addEventListener('click', () => {
        const cancelled = cancelActiveRequest();
        if (!cancelled) {
          renderMessage('error-output', 'Активных запросов нет — отменять нечего.', 'is-error');
        }
      });
    }
  }

  /* =========================================================
     ЗАДАНИЕ 6. ПАРАЛЛЕЛЬНЫЕ ЗАПРОСЫ
     ========================================================= */

  /**
   * 6.1. Три запроса параллельно через Promise.all с замером времени.
   * @returns {Promise<{post: object, user: object, comments: object[]}|null>}
   */
  async function fetchWithPromiseAll() {
    const startedAt = safeNow();
    renderMessage('parallel-output', 'Выполняем 3 запроса параллельно…');
    setLoading('fetch-promise-all', true);

    try {
      const [post, user, comments] = await Promise.all([
        fetch(`${API_BASE_URL}/posts/1`).then((response) => ensureOk(response)).then((response) => response.json()),
        fetch(`${API_BASE_URL}/users/1`).then((response) => ensureOk(response)).then((response) => response.json()),
        fetch(`${API_BASE_URL}/comments?postId=1`).then((response) => ensureOk(response)).then((response) => response.json()),
      ]);

      const duration = safeNow() - startedAt;

      render('parallel-output', `
        <div class="result-block">
          <p class="result-caption">Promise.all · 3 запроса · ${formatDuration(duration)}</p>
          <table class="data-table">
            <thead><tr><th>Запрос</th><th>Результат</th></tr></thead>
            <tbody>
              <tr><td>/posts/1</td><td>${escapeHtml(post.title)}</td></tr>
              <tr><td>/users/1</td><td>${escapeHtml(user.name)} — ${escapeHtml(user.email)}</td></tr>
              <tr><td>/comments?postId=1</td><td>комментариев: ${Array.isArray(comments) ? comments.length : 0}</td></tr>
            </tbody>
          </table>
          <p class="output-note">Promise.all запускает запросы одновременно: общее время ≈ самый долгий запрос,
          а не сумма всех. Если один запрос упадёт, весь Promise.all отклонится.</p>
        </div>`);

      return { post, user, comments };
    } catch (error) {
      renderError('parallel-output', 'Параллельные запросы не выполнены', error);
      return null;
    } finally {
      setLoading('fetch-promise-all', false);
    }
  }

  /**
   * 6.2. Promise.race: побеждает первый ответ; таймаут-предохранитель.
   * @returns {Promise<object|null>} данные победившего запроса
   */
  async function fetchWithPromiseRace() {
    const startedAt = safeNow();
    renderMessage('parallel-output', 'Гонка трёх запросов…');
    setLoading('fetch-promise-race', true);

    const candidates = [
      `${API_BASE_URL}/posts/1`,
      `${API_BASE_URL}/posts/2`,
      `${API_BASE_URL}/comments/1`,
    ];

    let timerId = null;

    try {
      const requests = candidates.map((url) => fetch(url)
        .then(async (response) => {
          await ensureOk(response);
          const data = await response.json();
          return { url, data, status: response.status };
        }));

      const timeoutPromise = new Promise((resolve, reject) => {
        timerId = setTimeout(() => {
          reject(new Error('Таймаут гонки: ни один запрос не ответил за 5 секунд'));
        }, 5000);
      });

      const winner = await Promise.race([...requests, timeoutPromise]);
      const duration = safeNow() - startedAt;

      render('parallel-output', `
        <div class="result-block">
          <p class="result-caption">Promise.race · победитель за ${formatDuration(duration)}</p>
          <table class="data-table">
            <thead><tr><th>Победивший запрос</th><th>Статус</th></tr></thead>
            <tbody><tr><td>${escapeHtml(winner.url.replace(API_BASE_URL, ''))}</td><td>${escapeHtml(winner.status)}</td></tr></tbody>
          </table>
          <p class="output-note">Практическое применение — таймаут: гонка между fetch и промисом,
          который отклоняется через N секунд. Как только срабатывает таймер, мы перестаём ждать медленный ответ.</p>
        </div>`);

      return winner;
    } catch (error) {
      renderError('parallel-output', 'Гонка не дала результата', error);
      return null;
    } finally {
      if (timerId) clearTimeout(timerId);
      setLoading('fetch-promise-race', false);
    }
  }

  /**
   * 6.3. Последовательные зависимые запросы (пользователь → посты → комментарии).
   * @returns {Promise<object|null>} собранные данные
   */
  async function fetchSequentialRequests() {
    const startedAt = safeNow();
    renderMessage('parallel-output', 'Выполняем зависимые запросы последовательно…');
    setLoading('fetch-sequential', true);

    try {
      const userResponse = await fetch(`${API_BASE_URL}/users/3`);
      await ensureOk(userResponse);
      const user = await userResponse.json();

      const postsResponse = await fetch(`${API_BASE_URL}/posts?userId=${user.id}`);
      await ensureOk(postsResponse);
      const posts = await postsResponse.json();

      const firstPost = Array.isArray(posts) && posts.length > 0 ? posts[0] : null;
      let comments = [];

      if (firstPost) {
        const commentsResponse = await fetch(`${API_BASE_URL}/comments?postId=${firstPost.id}`);
        await ensureOk(commentsResponse);
        comments = await commentsResponse.json();
      }

      const duration = safeNow() - startedAt;

      render('parallel-output', `
        <div class="result-block">
          <p class="result-caption">Последовательно · 3 запроса · ${formatDuration(duration)}</p>
          <p class="output-message">${escapeHtml(user.name)} · постов: ${Array.isArray(posts) ? posts.length : 0} ·
          комментариев к первому посту: ${Array.isArray(comments) ? comments.length : 0}</p>
          <p class="output-note">Каждый следующий URL зависит от ответа предыдущего, поэтому распараллелить нельзя.
          Время равно сумме всех запросов — сравните с Promise.all.</p>
        </div>`);

      return { user, posts, comments };
    } catch (error) {
      renderError('parallel-output', 'Последовательные запросы не выполнены', error);
      return null;
    } finally {
      setLoading('fetch-sequential', false);
    }
  }

  /**
   * 6.4. Навешивает обработчики на кнопки параллельных запросов.
   * @returns {void}
   */
  function setupParallelRequests() {
    bindAsyncClick('fetch-promise-all', fetchWithPromiseAll);
    bindAsyncClick('fetch-promise-race', fetchWithPromiseRace);
    bindAsyncClick('fetch-sequential', fetchSequentialRequests);
  }

  /* =========================================================
     ЗАДАНИЕ 7. РЕАЛЬНЫЕ СЦЕНАРИИ
     ========================================================= */

  /**
   * 7.1. Пользователь и все его посты.
   * @param {number} userId идентификатор пользователя
   * @returns {Promise<{user: object, posts: object[]}|null>}
   */
  async function fetchUserWithPosts(userId = 3) {
    renderMessage('real-output', 'Загружаем пользователя и его посты…');
    setLoading('fetch-user-posts', true);

    try {
      const userResponse = await fetch(`${API_BASE_URL}/users/${userId}`);
      await ensureOk(userResponse);
      const user = await userResponse.json();

      const postsResponse = await fetch(`${API_BASE_URL}/posts?userId=${userId}`);
      await ensureOk(postsResponse);
      const posts = await postsResponse.json();

      const postsHtml = Array.isArray(posts) && posts.length
        ? posts.slice(0, 6).map((post) => `
            <li><strong>${escapeHtml(post.title)}</strong><br><span class="output__hint">${escapeHtml(post.body.slice(0, 90))}…</span></li>`).join('')
        : '<li>Постов нет</li>';

      render('real-output', `
        <div class="result-block">
          <p class="result-caption">GET /users/${userId} + GET /posts?userId=${userId}</p>
          ${formatUserCard(user)}
          <p class="output-message">Постов: ${Array.isArray(posts) ? posts.length : 0} (показаны первые 6)</p>
          <ul class="result-list">${postsHtml}</ul>
          <p class="output-note">Запросы зависимые: сначала нужен id пользователя, затем его посты.
          Такие цепочки оформляют через async/await или then-цепочку.</p>
        </div>`);

      return { user, posts };
    } catch (error) {
      renderError('real-output', 'Не удалось загрузить пользователя с постами', error);
      return null;
    } finally {
      setLoading('fetch-user-posts', false);
    }
  }

  /**
   * 7.2. Поиск постов по ключевым словам (фильтрация на клиенте).
   * @param {string} query строка поиска
   * @returns {Promise<object[]|null>} найденные посты
   */
  async function fetchWithSearch(query = 'javascript') {
    const searchTerm = String(query || '').trim().toLowerCase();
    const url = buildQueryUrl(`${API_BASE_URL}/posts`, { _limit: 100 });

    renderMessage('real-output', `Ищем «${searchTerm || 'всё'}»…`);
    setLoading('fetch-search', true);

    try {
      const response = await fetch(url);
      await ensureOk(response);
      const posts = await response.json();

      const list = Array.isArray(posts) ? posts : [];
      const found = searchTerm
        ? list.filter((post) => `${post.title} ${post.body}`.toLowerCase().includes(searchTerm))
        : list;

      const resultHtml = found.length
        ? found.slice(0, 8).map((post) => `
            <li><strong>${escapeHtml(post.title)}</strong><br><span class="output__hint">${escapeHtml(post.body.slice(0, 100))}…</span></li>`).join('')
        : '<li>Ничего не найдено — попробуйте «qui», «est» или «javascript».</li>';

      render('real-output', `
        <div class="result-block">
          <p class="result-caption">Поиск «${escapeHtml(searchTerm || '—')}» · проверено ${list.length} постов · найдено ${found.length}</p>
          <ul class="result-list">${resultHtml}</ul>
          <p class="output-note">В реальном API поиск делают на сервере: GET /posts?q=слово.
          Здесь фильтр выполняется на клиенте, потому что JSONPlaceholder не поддерживает полнотекстовый поиск.</p>
        </div>`);

      return found;
    } catch (error) {
      renderError('real-output', 'Поиск не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-search', false);
    }
  }

  /**
   * 7.3. Симуляция загрузки файла: FormData + Blob + прогресс через XHR.
   * @returns {Promise<object|null>} ответ сервера или null
   */
  function simulateFileUpload() {
    const output = getEl('real-output');
    if (!output) return Promise.resolve(null);

    setLoading('fetch-upload', true);
    output.classList.remove('is-loading', 'is-error', 'is-success');
    output.innerHTML = `
      <div class="upload">
        <p class="upload__label">Загрузка pr14-report.txt</p>
        <div class="upload__track"><div class="upload__bar" id="upload-progress-bar"></div></div>
        <p class="upload__hint" id="upload-progress-label">Подготовка файла…</p>
      </div>`;

    const bar = getEl('upload-progress-bar');
    const label = getEl('upload-progress-label');

    const setProgress = (percent, text) => {
      if (bar) bar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
      if (label) label.textContent = text;
    };

    const blob = new Blob(
      [
        'Отчёт по практической работе №14\n',
        'Тема: Fetch API\n',
        'Студент: Губайдуллина Рания\n',
        `Сформирован: ${new Date().toLocaleString('ru-RU')}\n`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );

    const formData = new FormData();
    formData.append('file', blob, 'pr14-report.txt');
    formData.append('student', 'Губайдуллина Рания');
    formData.append('task', 'ПР14');

    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      let simulated = 0;

      // JSONPlaceholder не отдаёт реальный прогресс, поэтому анимируем шкалу.
      const simulation = setInterval(() => {
        simulated = Math.min(simulated + 7, 92);
        setProgress(simulated, `Загрузка: ${simulated}% (симуляция)`);
      }, 140);

      const finish = () => {
        clearInterval(simulation);
        setLoading('fetch-upload', false);
      };

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.round((event.loaded / event.total) * 100);
          setProgress(percent, `Загрузка: ${percent}% (реальный прогресс)`);
        }
      });

      xhr.addEventListener('load', () => {
        finish();
        setProgress(100, 'Загрузка завершена: 100%');

        let serverAnswer = null;
        try {
          serverAnswer = JSON.parse(xhr.responseText);
        } catch (error) {
          serverAnswer = { raw: xhr.responseText };
        }

        const success = xhr.status >= 200 && xhr.status < 300;
        output.classList.add(success ? 'is-success' : 'is-error');
        output.innerHTML += `
          <div class="result-block">
            <p class="result-caption">XHR POST /posts · статус ${xhr.status} · файл ${(blob.size / 1024).toFixed(2)} КБ</p>
            <p class="output-message">${success ? 'Файл успешно отправлен.' : 'Сервер ответил ошибкой.'}</p>
            <details class="result-details">
              <summary>Ответ сервера</summary>
              <pre class="output-pre">${escapeHtml(JSON.stringify(serverAnswer, null, 2))}</pre>
            </details>
            <p class="output-note">Для прогресса загрузки нужен XMLHttpRequest: у fetch нет события upload.progress.
            FormData и Blob при этом те же, что и с fetch.</p>
          </div>`;

        resolve(success ? serverAnswer : null);
      });

      xhr.addEventListener('error', () => {
        finish();
        output.classList.add('is-error');
        output.innerHTML += `
          <div class="output-error">
            <p class="output-error__title">Ошибка загрузки</p>
            <p class="output-error__text">Сервер не принял файл.</p>
            <p class="output-error__hint">Проверьте соединение и повторите попытку.</p>
          </div>`;
        resolve(null);
      });

      xhr.addEventListener('abort', () => {
        finish();
        setProgress(0, 'Загрузка отменена');
        resolve(null);
      });

      xhr.open('POST', `${API_BASE_URL}/posts`);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.send(formData);
    });
  }

  /**
   * 7.4. Кэширующая обёртка над fetch с TTL.
   * @param {number} ttlMs время жизни записи в миллисекундах
   * @returns {((url: string, options?: RequestInit) => Promise<{data: unknown, cached: boolean, cachedAt: number, key: string}>) & {clear: Function, size: Function}}
   */
  function createFetchCache(ttlMs = 60000) {
    const cache = new Map();

    /**
     * Возвращает данные из кэша или выполняет запрос.
     * @param {string} url адрес
     * @param {RequestInit} options опции fetch
     * @returns {Promise<{data: unknown, cached: boolean, cachedAt: number, key: string}>}
     */
    async function cachedFetch(url, options = {}) {
      const method = String(options.method || 'GET').toUpperCase();
      const bodyKey = typeof options.body === 'string' ? options.body : '';
      const key = `${method} ${url} ${bodyKey}`.trim();
      const now = Date.now();
      const entry = cache.get(key);

      if (entry && entry.expiresAt > now) {
        return { data: entry.data, cached: true, cachedAt: entry.cachedAt, key };
      }

      if (entry) {
        cache.delete(key);
      }

      const response = await fetch(url, options);
      await ensureOk(response);
      const parsed = await parseResponseBody(response);
      const data = parsed.data;

      cache.set(key, {
        data,
        cachedAt: now,
        expiresAt: now + ttlMs,
        ttlMs,
      });

      return { data, cached: false, cachedAt: now, key };
    }

    /** Полностью очищает кэш. */
    cachedFetch.clear = () => cache.clear();

    /** Возвращает количество записей в кэше. */
    cachedFetch.size = () => cache.size;

    /** Список ключей кэша (для отладки). */
    cachedFetch.keys = () => Array.from(cache.keys());

    return cachedFetch;
  }

  /**
   * Демонстрация кэша: два одинаковых запроса подряд.
   * @returns {Promise<object|null>} данные первого поста
   */
  async function runCacheScenario() {
    renderMessage('real-output', 'Выполняем первый запрос (кэш пуст)…');
    setLoading('fetch-cache', true);

    try {
      const url = `${API_BASE_URL}/posts/1`;
      const firstStartedAt = safeNow();
      const first = await demoCache(url);
      const firstDuration = safeNow() - firstStartedAt;

      const secondStartedAt = safeNow();
      const second = await demoCache(url);
      const secondDuration = safeNow() - secondStartedAt;

      render('real-output', `
        <div class="result-block">
          <p class="result-caption">Кэш с TTL 10 секунд · ключ ${escapeHtml(first.key)}</p>
          <table class="data-table">
            <thead><tr><th>Запрос</th><th>Из кэша</th><th>Время</th></tr></thead>
            <tbody>
              <tr><td>Первый</td><td><span class="status-pill status-pill--fail">нет</span></td><td>${formatDuration(firstDuration)}</td></tr>
              <tr><td>Второй</td><td><span class="status-pill status-pill--ok">да</span></td><td>${formatDuration(secondDuration)}</td></tr>
            </tbody>
          </table>
          <p class="output-message">Заголовок поста: ${escapeHtml(first.data && first.data.title)}</p>
          <p class="output-note">Второй вызов не идёт в сеть: данные взяты из Map.
          Через 10 секунд запись устареет и запрос выполнится заново. Для не-GET запросов кэш отключают.</p>
        </div>`);

      return first.data;
    } catch (error) {
      renderError('real-output', 'Сценарий с кэшем не выполнен', error);
      return null;
    } finally {
      setLoading('fetch-cache', false);
    }
  }

  /**
   * 7.5. Навешивает обработчики на кнопки реальных сценариев.
   * @returns {void}
   */
  function setupRealScenarios() {
    bindAsyncClick('fetch-user-posts', () => fetchUserWithPosts());
    bindAsyncClick('fetch-search', () => {
      const input = getEl('search-query');
      const query = input && input.value ? input.value : 'javascript';
      return fetchWithSearch(query);
    });
    bindAsyncClick('fetch-upload', simulateFileUpload);
    bindAsyncClick('fetch-cache', runCacheScenario);
  }

  /* =========================================================
     ИНИЦИАЛИЗАЦИЯ
     ========================================================= */

  /**
   * Навешивает асинхронный обработчик клика и логирует необработанные ошибки.
   * @param {string} elementId id элемента
   * @param {Function} handler обработчик
   * @returns {void}
   */
  function bindAsyncClick(elementId, handler) {
    const element = getEl(elementId);
    if (!element) return;
    element.addEventListener('click', () => {
      Promise.resolve()
        .then(() => handler())
        .catch((error) => {
          console.error('[ПР14] Необработанная ошибка обработчика:', error);
        });
    });
  }

  /**
   * Подключает все обработчики интерфейса.
   * @returns {void}
   */
  function initFetchDemo() {
    if (typeof document === 'undefined') return;
    setupGetRequests();
    setupCrudRequests();
    setupHeadersAndParams();
    setupResponseHandling();
    setupErrorHandling();
    setupParallelRequests();
    setupRealScenarios();
    console.info('[ПР14] Интерфейс Fetch API готов к работе.');
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initFetchDemo, { once: true });
    } else {
      initFetchDemo();
    }
  }

  /* =========================================================
     ЭКСПОРТ ДЛЯ ТЕСТОВ
     ========================================================= */

  const FetchTasks = {
    API_BASE_URL,
    DEFAULT_TIMEOUT_MS,
    RETRY_ATTEMPTS,
    RETRY_BASE_DELAY_MS,
    IMAGE_URL,
    NETWORK_TEST_URL,

    // Задание 1
    fetchGetRequest,
    fetchJsonData,
    fetchWithError,
    setupGetRequests,

    // Задание 2
    fetchPostRequest,
    fetchPutRequest,
    fetchPatchRequest,
    fetchDeleteRequest,
    setupCrudRequests,

    // Задание 3
    fetchWithHeaders,
    fetchWithAuth,
    fetchWithParams,
    fetchWithTimeout,
    fetchWithSignalTimeout,
    setupHeadersAndParams,

    // Задание 4
    fetchAndCheckStatus,
    fetchAndReadHeaders,
    fetchBlobData,
    fetchWithFormData,
    setupResponseHandling,

    // Задание 5
    fetchNetworkError,
    fetchHttpError,
    fetchWithAbort,
    cancelActiveRequest,
    fetchWithRetry,
    runRetryDemo,
    setupErrorHandling,

    // Задание 6
    fetchWithPromiseAll,
    fetchWithPromiseRace,
    fetchSequentialRequests,
    setupParallelRequests,

    // Задание 7
    fetchUserWithPosts,
    fetchWithSearch,
    simulateFileUpload,
    createFetchCache,
    runCacheScenario,
    setupRealScenarios,

    // Вспомогательные функции
    safeNow,
    formatDuration,
    escapeHtml,
    getEl,
    render,
    renderMessage,
    renderError,
    setLoading,
    sleep,
    buildQueryUrl,
    buildJsonOptions,
    buildFormDataOptions,
    parseResponseBody,
    ensureOk,
    describeHttpStatus,
    describeError,
    formatUserCard,
    formatPostCard,
    toBasicAuth,
    initFetchDemo,
  };

  global.FetchTasks = FetchTasks;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FetchTasks;
  }
})(typeof window !== 'undefined' ? window : globalThis);
