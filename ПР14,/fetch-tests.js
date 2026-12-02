/**
 * @author | ПР14 | Fetch API
 *
 * Тесты на чистом JavaScript, без внешних библиотек.
 * Свой мини-раннер: describe / it, assertEqual / assertTrue / assertThrows / assertRejects.
 * Внешние запросы не выполняются: fetch подменяется моками.
 *
 * Запуск: открыть index.html — тесты стартуют автоматически,
 * результаты видны в консоли (F12 → Console) и в блоке «Тесты».
 */
(function (global) {
  'use strict';

  const tasks = global.FetchTasks || {};
  const hasDom = typeof document !== 'undefined';

  /* =========================================================
     МИНИ-РАННЕР
     ========================================================= */

  /** @type {Array<{name: string, tests: Array<{name: string, fn: Function}>}>} */
  const suites = [];
  /** @type {{name: string, tests: Array<{name: string, fn: Function}>}|null} */
  let currentSuite = null;

  /**
   * Объявляет группу тестов.
   * @param {string} name название группы
   * @param {Function} fn функция, регистрирующая тесты через it()
   * @returns {void}
   */
  function describe(name, fn) {
    const suite = { name, tests: [] };
    suites.push(suite);
    const previous = currentSuite;
    currentSuite = suite;
    try {
      fn();
    } finally {
      currentSuite = previous;
    }
  }

  /**
   * Объявляет тест внутри текущей группы.
   * @param {string} name название теста
   * @param {Function} fn тело теста (может быть async)
   * @returns {void}
   */
  function it(name, fn) {
    if (!currentSuite) {
      currentSuite = { name: 'Без группы', tests: [] };
      suites.push(currentSuite);
    }
    currentSuite.tests.push({ name, fn });
  }

  /** Ошибка проверки. */
  class AssertionError extends Error {
    constructor(message) {
      super(message);
      this.name = 'AssertionError';
    }
  }

  /**
   * Печатает значение для сообщения об ошибке.
   * @param {unknown} value значение
   * @returns {string}
   */
  function formatValue(value) {
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'function') return 'function';
    try {
      return JSON.stringify(value);
    } catch (error) {
      return String(value);
    }
  }

  /**
   * Глубокое сравнение значений (примитивы, массивы, объекты).
   * @param {unknown} a первое значение
   * @param {unknown} b второе значение
   * @returns {boolean}
   */
  function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b) return false;
    if (a === null || b === null) return false;
    if (typeof a !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;

    return keysA.every((key) => deepEqual(a[key], b[key]));
  }

  /**
   * Проверяет, что значения равны.
   * @param {unknown} actual фактическое значение
   * @param {unknown} expected ожидаемое значение
   * @param {string} message пояснение
   * @returns {void}
   * @throws {AssertionError}
   */
  function assertEqual(actual, expected, message = '') {
    if (!deepEqual(actual, expected)) {
      throw new AssertionError(
        `${message ? `${message}: ` : ''}ожидалось ${formatValue(expected)}, получено ${formatValue(actual)}`
      );
    }
  }

  /**
   * Проверяет, что значение истинно.
   * @param {unknown} value значение
   * @param {string} message пояснение
   * @returns {void}
   * @throws {AssertionError}
   */
  function assertTrue(value, message = '') {
    if (!value) {
      throw new AssertionError(`${message ? `${message}: ` : ''}ожидалось истинное значение, получено ${formatValue(value)}`);
    }
  }

  /**
   * Проверяет, что значение ложно.
   * @param {unknown} value значение
   * @param {string} message пояснение
   * @returns {void}
   * @throws {AssertionError}
   */
  function assertFalse(value, message = '') {
    if (value) {
      throw new AssertionError(`${message ? `${message}: ` : ''}ожидалось ложное значение, получено ${formatValue(value)}`);
    }
  }

  /**
   * Проверяет, что функция выбрасывает ошибку.
   * @param {Function} fn проверяемая функция
   * @param {string} message пояснение
   * @returns {Error} пойманная ошибка
   * @throws {AssertionError}
   */
  function assertThrows(fn, message = '') {
    let thrown = null;
    try {
      fn();
    } catch (error) {
      thrown = error;
    }
    if (!thrown) {
      throw new AssertionError(`${message ? `${message}: ` : ''}функция не выбросила ошибку`);
    }
    return thrown;
  }

  /**
   * Проверяет, что промис отклонён (для async-функций).
   * @param {Promise|Function} valueOrFn промис или функция, возвращающая промис
   * @param {string} expectedName ожидаемое имя ошибки (необязательно)
   * @param {string} message пояснение
   * @returns {Promise<Error>} пойманная ошибка
   * @throws {AssertionError}
   */
  async function assertRejects(valueOrFn, expectedName = '', message = '') {
    const promise = typeof valueOrFn === 'function' ? valueOrFn() : valueOrFn;
    let thrown = null;

    try {
      await promise;
    } catch (error) {
      thrown = error;
    }

    if (!thrown) {
      throw new AssertionError(`${message ? `${message}: ` : ''}промис не был отклонён`);
    }
    if (expectedName && thrown.name !== expectedName) {
      throw new AssertionError(
        `ожидалась ошибка ${expectedName}, получено ${thrown.name}: ${thrown.message}`
      );
    }
    return thrown;
  }

  /* =========================================================
     МОКИ FETCH
     ========================================================= */

  /**
   * Создаёт мок fetch и запоминает вызовы.
   * @param {(context: {url: string, options: RequestInit, callIndex: number}) => Response|Promise<Response>} handler обработчик
   * @returns {Function} мок с массивом calls
   */
  function createMockFetch(handler) {
    const calls = [];
    const mock = async (url, options = {}) => {
      calls.push({ url: String(url), options: options || {} });
      return handler({ url: String(url), options: options || {}, callIndex: calls.length - 1 });
    };
    mock.calls = calls;
    return mock;
  }

  /**
   * Создаёт объект, похожий на Response.
   * @param {unknown} data тело ответа
   * @param {object} init настройки (status, ok, headers, url)
   * @returns {object} псевдо-Response
   */
  function jsonResponse(data, init = {}) {
    const status = init.status === undefined ? 200 : init.status;
    const headerEntries = Object.entries(init.headers || { 'content-type': 'application/json' });
    const headerMap = {};
    headerEntries.forEach(([key, value]) => {
      headerMap[key.toLowerCase()] = value;
    });

    return {
      ok: init.ok === undefined ? status >= 200 && status < 300 : init.ok,
      status,
      statusText: init.statusText || (status >= 200 && status < 300 ? 'OK' : 'Error'),
      url: init.url || 'https://example.test/resource',
      headers: {
        get: (name) => headerMap[String(name).toLowerCase()] || null,
        forEach: (callback) => Object.entries(headerMap).forEach(([key, value]) => callback(value, key)),
      },
      json: async () => {
        if (typeof data === 'string') return JSON.parse(data);
        return data;
      },
      text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
    };
  }

  /**
   * Ошибка отмены, как её отдаёт браузер.
   * @returns {Error}
   */
  function createAbortError() {
    if (typeof DOMException === 'function') {
      return new DOMException('Запрос отменён', 'AbortError');
    }
    const error = new Error('Запрос отменён');
    error.name = 'AbortError';
    return error;
  }

  /**
   * Мок fetch, который «висит» и уважает AbortSignal.
   * @param {number} delayMs задержка ответа
   * @returns {Function} мок
   */
  function createHangingFetch(delayMs = 500) {
    return createMockFetch(({ options }) => new Promise((resolve, reject) => {
      const signal = options && options.signal;
      if (signal && signal.aborted) {
        reject(createAbortError());
        return;
      }

      const timer = setTimeout(() => resolve(jsonResponse({ ok: true })), delayMs);

      if (signal && typeof signal.addEventListener === 'function') {
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(createAbortError());
        }, { once: true });
      }
    }));
  }

  /**
   * Подменяет глобальный fetch на время теста и гарантированно возвращает прежний.
   * @param {Function} mock мок
   * @param {Function} fn тело теста
   * @returns {Promise<unknown>}
   */
  async function withFetch(mock, fn) {
    const original = global.fetch;
    global.fetch = mock;
    try {
      return await fn();
    } finally {
      global.fetch = original;
    }
  }

  /**
   * Пауза для тестов.
   * @param {number} ms миллисекунды
   * @returns {Promise<void>}
   */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Читает текст блока вывода.
   * @param {string} id идентификатор элемента
   * @returns {string}
   */
  function readOutput(id) {
    if (!hasDom) return '';
    const element = document.getElementById(id);
    return element ? element.textContent : '';
  }

  /* =========================================================
     ТЕСТОВЫЕ ДАННЫЕ
     ========================================================= */

  const SAMPLE_POST = {
    userId: 1,
    id: 1,
    title: 'Тестовый заголовок',
    body: 'Тестовое тело поста',
  };

  const SAMPLE_USERS = [
    {
      id: 1,
      name: 'Иван Петров',
      email: 'ivan@example.com',
      phone: '555-01-01',
      address: { city: 'Москва' },
    },
    {
      id: 2,
      name: 'Мария Сидорова',
      email: 'maria@example.com',
      phone: '555-01-02',
      address: { city: 'Казань' },
    },
  ];

  /* =========================================================
     ГРУППА 1. ХЕЛПЕРЫ
     ========================================================= */

  describe('Хелперы и утилиты', () => {
    it('FetchTasks загружен и содержит функции заданий', () => {
      assertTrue(typeof tasks.fetchGetRequest === 'function', 'fetchGetRequest');
      assertTrue(typeof tasks.fetchWithRetry === 'function', 'fetchWithRetry');
      assertTrue(typeof tasks.createFetchCache === 'function', 'createFetchCache');
    });

    it('buildQueryUrl добавляет параметры в URL', () => {
      const url = tasks.buildQueryUrl('https://example.test/posts', { _limit: 5, _sort: 'id' });
      assertTrue(url.includes('_limit=5'), 'параметр _limit');
      assertTrue(url.includes('_sort=id'), 'параметр _sort');
      assertTrue(url.startsWith('https://example.test/posts?'), 'базовый путь');
    });

    it('buildQueryUrl пропускает null и undefined', () => {
      const url = tasks.buildQueryUrl('https://example.test/posts', { a: 1, b: null, c: undefined });
      assertTrue(url.includes('a=1'));
      assertFalse(url.includes('b='), 'null не должен попасть в URL');
      assertFalse(url.includes('c='), 'undefined не должен попасть в URL');
    });

    it('buildJsonOptions ставит метод и Content-Type', () => {
      const options = tasks.buildJsonOptions({ title: 'test' }, 'POST');
      assertEqual(options.method, 'POST');
      assertTrue(options.headers['Content-Type'].includes('application/json'));
    });

    it('buildJsonOptions сериализует тело в JSON', () => {
      const options = tasks.buildJsonOptions({ title: 'test', userId: 1 });
      assertEqual(typeof options.body, 'string');
      assertEqual(JSON.parse(options.body).userId, 1);
    });

    it('buildFormDataOptions не задаёт Content-Type вручную', () => {
      const formData = new FormData();
      formData.append('field', 'value');
      const options = tasks.buildFormDataOptions(formData, 'POST');
      assertEqual(options.method, 'POST');
      assertEqual(options.headers, undefined, 'браузер сам добавит boundary');
    });

    it('parseResponseBody читает JSON', async () => {
      const parsed = await tasks.parseResponseBody(jsonResponse({ answer: 42 }));
      assertEqual(parsed.format, 'json');
      assertEqual(parsed.data.answer, 42);
    });

    it('parseResponseBody возвращает текст для text/plain', async () => {
      const parsed = await tasks.parseResponseBody(jsonResponse('просто текст', {
        headers: { 'content-type': 'text/plain' },
      }));
      assertEqual(parsed.format, 'text');
      assertEqual(parsed.data, 'просто текст');
    });

    it('parseResponseBody не падает на битом JSON', async () => {
      const brokenResponse = {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
        text: async () => '<html>oops</html>',
      };
      const parsed = await tasks.parseResponseBody(brokenResponse);
      assertEqual(parsed.format, 'text');
    });

    it('ensureOk возвращает ответ со статусом 200', async () => {
      const response = jsonResponse({ ok: true });
      const result = await tasks.ensureOk(response);
      assertEqual(result.status, 200);
    });

    it('ensureOk бросает HttpError при 404', async () => {
      const error = await assertRejects(
        () => tasks.ensureOk(jsonResponse({}, { status: 404, statusText: 'Not Found' })),
        'HttpError'
      );
      assertEqual(error.status, 404);
    });

    it('describeHttpStatus объясняет 404 и 500', () => {
      assertEqual(tasks.describeHttpStatus(404).ok, false);
      assertEqual(tasks.describeHttpStatus(404).label, 'Не найдено');
      assertEqual(tasks.describeHttpStatus(500).label, 'Ошибка сервера');
      assertEqual(tasks.describeHttpStatus(200).ok, true);
    });

    it('describeError распознаёт AbortError', () => {
      const info = tasks.describeError(createAbortError());
      assertEqual(info.type, 'abort');
      assertTrue(info.message.includes('отменён'));
    });

    it('describeError распознаёт HttpError', () => {
      const error = new Error('HTTP 404');
      error.name = 'HttpError';
      error.status = 404;
      assertEqual(tasks.describeError(error).type, 'http');
    });

    it('formatUserCard содержит имя, email и телефон', () => {
      const html = tasks.formatUserCard(SAMPLE_USERS[0]);
      assertTrue(html.includes('Иван Петров'));
      assertTrue(html.includes('ivan@example.com'));
      assertTrue(html.includes('555-01-01'));
    });

    it('escapeHtml защищает от инъекции разметки', () => {
      const html = tasks.escapeHtml('<script>alert(1)</script>');
      assertFalse(html.includes('<script>'));
      assertTrue(html.includes('&lt;script&gt;'));
    });
  });

  /* =========================================================
     ГРУППА 2. GET-ЗАПРОСЫ
     ========================================================= */

  describe('GET-запросы', () => {
    it('fetchGetRequest возвращает пост и выводит его', async () => {
      const mock = createMockFetch(() => jsonResponse(SAMPLE_POST));
      const post = await withFetch(mock, () => tasks.fetchGetRequest());

      assertEqual(post.title, 'Тестовый заголовок');
      if (hasDom) {
        assertTrue(readOutput('get-output').includes('Тестовый заголовок'));
      }
    });

    it('fetchGetRequest обрабатывает HTTP 404 без исключения', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 404, statusText: 'Not Found' }));
      const post = await withFetch(mock, () => tasks.fetchGetRequest());

      assertEqual(post, null);
      if (hasDom) {
        const output = readOutput('get-output');
        assertTrue(output.includes('404'), 'сообщение должно содержать статус');
        assertTrue(document.getElementById('get-output').classList.contains('is-error'));
      }
    });

    it('fetchGetRequest корректно показывает не-JSON ответ', async () => {
      const mock = createMockFetch(() => jsonResponse('Сервер вернул HTML', {
        headers: { 'content-type': 'text/html' },
      }));
      const result = await withFetch(mock, () => tasks.fetchGetRequest());

      assertEqual(typeof result, 'string');
      assertEqual(result, 'Сервер вернул HTML');
      if (hasDom) {
        assertTrue(readOutput('get-output').includes('не-JSON'));
      }
    });

    it('fetchJsonData строит карточки пользователей', async () => {
      const mock = createMockFetch(() => jsonResponse(SAMPLE_USERS));
      const users = await withFetch(mock, () => tasks.fetchJsonData());

      assertEqual(users.length, 2);
      if (hasDom) {
        const cards = document.getElementById('get-data');
        assertTrue(cards.innerHTML.includes('Иван Петров'));
        assertTrue(cards.innerHTML.includes('maria@example.com'));
        assertTrue(cards.querySelectorAll('.user-card').length === 2);
      }
    });

    it('fetchWithError различает HTTP и сетевую ошибку', async () => {
      const mock = createMockFetch(({ url }) => {
        if (url.includes('999999')) {
          return jsonResponse({}, { status: 404, statusText: 'Not Found' });
        }
        throw new TypeError('Failed to fetch');
      });

      const result = await withFetch(mock, () => tasks.fetchWithError());

      assertTrue(result.http.includes('404'));
      assertTrue(result.network.includes('TypeError'));
    });
  });

  /* =========================================================
     ГРУППА 3. CRUD
     ========================================================= */

  describe('POST, PUT, PATCH, DELETE', () => {
    it('fetchPostRequest отправляет JSON с правильными заголовками', async () => {
      const mock = createMockFetch(({ options }) => jsonResponse(
        { ...JSON.parse(options.body), id: 101 },
        { status: 201, statusText: 'Created' }
      ));

      const created = await withFetch(mock, () => tasks.fetchPostRequest());
      const request = mock.calls[0];

      assertEqual(request.options.method, 'POST');
      assertTrue(request.options.headers['Content-Type'].includes('application/json'));
      assertEqual(JSON.parse(request.options.body).userId, 1);
      assertEqual(created.id, 101);
    });

    it('fetchPutRequest заменяет объект целиком', async () => {
      const mock = createMockFetch(({ options }) => jsonResponse(JSON.parse(options.body)));
      const updated = await withFetch(mock, () => tasks.fetchPutRequest());
      const sent = JSON.parse(mock.calls[0].options.body);

      assertEqual(mock.calls[0].options.method, 'PUT');
      assertTrue('body' in sent, 'PUT должен содержать все поля');
      assertTrue('userId' in sent, 'PUT должен содержать userId');
      assertEqual(updated.title, 'Полное обновление через PUT');
    });

    it('fetchPatchRequest отправляет только изменённое поле', async () => {
      const mock = createMockFetch(({ options }) => jsonResponse(JSON.parse(options.body)));
      await withFetch(mock, () => tasks.fetchPatchRequest());
      const sent = JSON.parse(mock.calls[0].options.body);

      assertEqual(mock.calls[0].options.method, 'PATCH');
      assertEqual(Object.keys(sent).length, 1, 'PATCH передаёт только title');
      assertTrue('title' in sent);
    });

    it('fetchDeleteRequest проверяет статус удаления', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 200 }));
      const isDeleted = await withFetch(mock, () => tasks.fetchDeleteRequest());

      assertEqual(mock.calls[0].options.method, 'DELETE');
      assertEqual(isDeleted, true);
    });

    it('fetchDeleteRequest возвращает false при ошибке сервера', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 500, statusText: 'Server Error' }));
      const isDeleted = await withFetch(mock, () => tasks.fetchDeleteRequest());
      assertEqual(isDeleted, false);
    });
  });

  /* =========================================================
     ГРУППА 4. ЗАГОЛОВКИ И ПАРАМЕТРЫ
     ========================================================= */

  describe('Заголовки и параметры', () => {
    it('fetchWithHeaders отправляет X-Custom-Header и Authorization', async () => {
      const mock = createMockFetch(() => jsonResponse([SAMPLE_POST]));
      await withFetch(mock, () => tasks.fetchWithHeaders());
      const headers = mock.calls[0].options.headers;

      assertEqual(headers['X-Custom-Header'], 'PR14-Gubaydullina');
      assertTrue(headers.Authorization.startsWith('Bearer '));
    });

    it('fetchWithAuth передаёт Bearer-токен', async () => {
      const mock = createMockFetch(() => jsonResponse(SAMPLE_USERS[1]));
      const user = await withFetch(mock, () => tasks.fetchWithAuth('test-token'));
      const headers = mock.calls[0].options.headers;

      assertEqual(headers.Authorization, 'Bearer test-token');
      assertEqual(user.name, 'Мария Сидорова');
    });

    it('fetchWithAuth обрабатывает отказ 401', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 401, statusText: 'Unauthorized' }));
      const user = await withFetch(mock, () => tasks.fetchWithAuth('wrong-token'));

      assertEqual(user, null);
      if (hasDom) {
        assertTrue(readOutput('headers-output').includes('401'));
      }
    });

    it('fetchWithParams добавляет _limit, _sort и _order', async () => {
      const mock = createMockFetch(() => jsonResponse([SAMPLE_POST]));
      await withFetch(mock, () => tasks.fetchWithParams());
      const url = mock.calls[0].url;

      assertTrue(url.includes('_limit=5'));
      assertTrue(url.includes('_sort=id'));
      assertTrue(url.includes('_order=desc'));
    });

    it('fetchWithSignalTimeout прерывает зависший запрос', async () => {
      const mock = createHangingFetch(1000);

      const error = await assertRejects(
        () => withFetch(mock, () => tasks.fetchWithSignalTimeout('https://example.test/slow', {}, 25)),
        'TimeoutError'
      );

      assertTrue(error.message.includes('таймаут'));
    });

    it('fetchWithTimeout возвращает данные при быстром ответе', async () => {
      const mock = createMockFetch(() => jsonResponse([SAMPLE_POST]));
      const data = await withFetch(mock, () => tasks.fetchWithTimeout('https://example.test/posts', 100));
      assertEqual(Array.isArray(data), true);
      assertEqual(data.length, 1);
    });
  });

  /* =========================================================
     ГРУППА 5. ОШИБКИ, ОТМЕНА, RETRY
     ========================================================= */

  describe('Ошибки, отмена и повторные попытки', () => {
    it('fetchWithRetry успешен с третьей попытки', async () => {
      const mock = createMockFetch(({ callIndex }) => {
        if (callIndex < 2) throw new TypeError('Network failed');
        return jsonResponse(SAMPLE_POST);
      });

      const result = await withFetch(mock, () => tasks.fetchWithRetry(
        'https://example.test/posts/1',
        { retryBaseDelay: 5 },
        2
      ));

      assertEqual(result.attempts, 3);
      assertEqual(result.response.status, 200);
      assertEqual(mock.calls.length, 3);
    });

    it('fetchWithRetry бросает ошибку после исчерпания попыток', async () => {
      const mock = createMockFetch(() => {
        throw new TypeError('Network down');
      });

      const error = await assertRejects(
        () => withFetch(mock, () => tasks.fetchWithRetry(
          'https://example.test/posts/1',
          { retryBaseDelay: 5 },
          2
        )),
        'TypeError'
      );

      assertEqual(error.name, 'TypeError');
      assertEqual(mock.calls.length, 3);
    });

    it('fetchWithRetry не повторяет запрос с 404', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 404, statusText: 'Not Found' }));

      await assertRejects(
        () => withFetch(mock, () => tasks.fetchWithRetry(
          'https://example.test/posts/999',
          { retryBaseDelay: 5 },
          2
        )),
        'HttpError'
      );

      assertEqual(mock.calls.length, 1, '404 повторять бессмысленно');
    });

    it('fetchWithRetry с retries = 0 делает одну попытку', async () => {
      const mock = createMockFetch(() => jsonResponse(SAMPLE_POST));
      const result = await withFetch(mock, () => tasks.fetchWithRetry(
        'https://example.test/posts/1',
        {},
        0
      ));

      assertEqual(result.attempts, 1);
      assertEqual(mock.calls.length, 1);
    });

    it('fetchWithRetry выдерживает экспоненциальную задержку', async () => {
      const mock = createMockFetch(() => {
        throw new TypeError('down');
      });
      const startedAt = Date.now();

      await assertRejects(
        () => withFetch(mock, () => tasks.fetchWithRetry(
          'https://example.test/posts/1',
          { retryBaseDelay: 20 },
          2
        )),
        'TypeError'
      );

      const elapsed = Date.now() - startedAt;
      assertTrue(elapsed >= 50, `задержки 20 + 40 мс, прошло ${elapsed} мс`);
    });

    it('fetchWithAbort отменяется через cancelActiveRequest', async () => {
      const mock = createHangingFetch(1000);

      await withFetch(mock, async () => {
        const request = tasks.fetchWithAbort();
        await sleep(20);
        const cancelled = tasks.cancelActiveRequest();
        assertEqual(cancelled, true, 'должен быть активный запрос');
        await request;
      });

      if (hasDom) {
        const output = readOutput('error-output');
        assertTrue(output.includes('отмен'), 'сообщение об отмене');
        assertTrue(output.includes('AbortError'));
      }
    });

    it('cancelActiveRequest возвращает false, если нечего отменять', () => {
      assertEqual(tasks.cancelActiveRequest(), false);
    });

    it('fetchNetworkError перехватывает сетевой сбой', async () => {
      const mock = createMockFetch(() => {
        throw new TypeError('Failed to fetch');
      });
      const result = await withFetch(mock, () => tasks.fetchNetworkError());

      assertEqual(result.name, 'TypeError');
      if (hasDom) {
        assertTrue(readOutput('error-output').includes('Сетевая ошибка'));
      }
    });

    it('fetchHttpError сообщает о статусе 404', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 404, statusText: 'Not Found' }));
      const result = await withFetch(mock, () => tasks.fetchHttpError());

      assertEqual(result.status, 404);
      if (hasDom) {
        assertTrue(readOutput('error-output').includes('404'));
      }
    });
  });

  /* =========================================================
     ГРУППА 6. КЭШ
     ========================================================= */

  describe('Кэширование fetch с TTL', () => {
    it('createFetchCache возвращает функцию с методами управления', () => {
      const cachedFetch = tasks.createFetchCache(1000);
      assertEqual(typeof cachedFetch, 'function');
      assertEqual(typeof cachedFetch.clear, 'function');
      assertEqual(typeof cachedFetch.size, 'function');
    });

    it('повторный запрос берётся из кэша', async () => {
      const mock = createMockFetch(() => jsonResponse({ title: 'cache' }));
      const cachedFetch = tasks.createFetchCache(1000);

      const first = await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));
      const second = await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));

      assertEqual(first.cached, false);
      assertEqual(second.cached, true);
      assertEqual(mock.calls.length, 1);
      assertEqual(second.data.title, 'cache');
    });

    it('после истечения TTL данные запрашиваются заново', async () => {
      const mock = createMockFetch(() => jsonResponse({ value: Math.random() }));
      const cachedFetch = tasks.createFetchCache(20);

      await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));
      await sleep(35);
      const refreshed = await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));

      assertEqual(refreshed.cached, false);
      assertEqual(mock.calls.length, 2);
    });

    it('TTL = 0 не кэширует вообще', async () => {
      const mock = createMockFetch(() => jsonResponse({ value: 1 }));
      const cachedFetch = tasks.createFetchCache(0);

      await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));
      await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));

      assertEqual(mock.calls.length, 2);
    });

    it('разные URL кэшируются раздельно', async () => {
      const mock = createMockFetch(({ url }) => jsonResponse({ url }));
      const cachedFetch = tasks.createFetchCache(1000);

      await withFetch(mock, async () => {
        await cachedFetch('https://example.test/posts/1');
        await cachedFetch('https://example.test/posts/2');
      });

      assertEqual(mock.calls.length, 2);
      assertEqual(cachedFetch.size(), 2);
    });

    it('clear очищает кэш', async () => {
      const mock = createMockFetch(() => jsonResponse({ value: 1 }));
      const cachedFetch = tasks.createFetchCache(1000);

      await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));
      cachedFetch.clear();
      assertEqual(cachedFetch.size(), 0);

      await withFetch(mock, () => cachedFetch('https://example.test/posts/1'));
      assertEqual(mock.calls.length, 2);
    });

    it('кэш не сохраняет ответы с ошибкой', async () => {
      const mock = createMockFetch(() => jsonResponse({}, { status: 500 }));

      await assertRejects(
        () => withFetch(mock, () => tasks.createFetchCache(1000)('https://example.test/posts/1')),
        'HttpError'
      );

      assertEqual(mock.calls.length, 1);
    });
  });

  /* =========================================================
     ГРУППА 7. ПАРАЛЛЕЛЬНОСТЬ И ФОРМАТЫ
     ========================================================= */

  describe('Параллельные запросы и форматы данных', () => {
    it('fetchWithPromiseAll собирает три результата', async () => {
      const mock = createMockFetch(({ url }) => {
        if (url.includes('/users/')) return jsonResponse(SAMPLE_USERS[0]);
        if (url.includes('/comments')) return jsonResponse([{ id: 1 }, { id: 2 }]);
        return jsonResponse(SAMPLE_POST);
      });

      const result = await withFetch(mock, () => tasks.fetchWithPromiseAll());

      assertEqual(result.post.title, 'Тестовый заголовок');
      assertEqual(result.user.name, 'Иван Петров');
      assertEqual(result.comments.length, 2);
    });

    it('fetchWithPromiseRace возвращает первый ответ', async () => {
      const delays = { '/posts/1': 40, '/posts/2': 10, '/comments/1': 25 };
      const mock = createMockFetch(({ url }) => {
        const key = Object.keys(delays).find((path) => url.endsWith(path));
        const delay = key ? delays[key] : 5;
        return new Promise((resolve) => {
          setTimeout(() => resolve(jsonResponse({ url })), delay);
        });
      });

      const winner = await withFetch(mock, () => tasks.fetchWithPromiseRace());

      assertTrue(winner.url.includes('/posts/2'), `победил ${winner.url}`);
    });

    it('fetchWithFormData отправляет FormData без ручного Content-Type', async () => {
      const mock = createMockFetch(() => jsonResponse({ id: 101 }, { status: 201 }));
      await withFetch(mock, () => tasks.fetchWithFormData());

      const request = mock.calls[0];
      assertEqual(request.options.method, 'POST');
      assertEqual(request.options.headers, undefined, 'Content-Type задаёт браузер');
      assertTrue(request.options.body instanceof FormData, 'тело — FormData');
      assertEqual(request.options.body.get('student'), 'Губайдуллина Рания');
    });

    it('JSON-тело — строка, FormData — объект FormData', () => {
      const jsonOptions = tasks.buildJsonOptions({ a: 1 }, 'POST');
      const formData = new FormData();
      formData.append('a', '1');
      const formOptions = tasks.buildFormDataOptions(formData, 'POST');

      assertEqual(typeof jsonOptions.body, 'string');
      assertTrue(formOptions.body instanceof FormData);
      assertFalse(typeof formOptions.body === 'string');
    });

    it('fetchAndCheckStatus различает успешный и неуспешный ответ', async () => {
      const mock = createMockFetch(({ url }) => {
        if (url.includes('999999')) return jsonResponse({}, { status: 404 });
        return jsonResponse(SAMPLE_POST);
      });

      const results = await withFetch(mock, () => tasks.fetchAndCheckStatus());
      const failed = results.find((item) => item.status === 404);
      const success = results.find((item) => item.status === 200);

      assertEqual(failed.ok, false);
      assertEqual(success.ok, true);
    });

    it('fetchAndReadHeaders собирает заголовки ответа', async () => {
      const mock = createMockFetch(() => jsonResponse(SAMPLE_POST, {
        headers: { 'content-type': 'application/json', 'x-total-count': '100' },
      }));

      const headers = await withFetch(mock, () => tasks.fetchAndReadHeaders());
      const names = headers.map((header) => header.name);

      assertTrue(names.includes('content-type'));
      assertTrue(names.includes('x-total-count'));
    });
  });

  /* =========================================================
     ЗАПУСК И ОТЧЁТ
     ========================================================= */

  const PASS_STYLE = 'color:#1a7f4b;font-weight:bold';
  const FAIL_STYLE = 'color:#c62828;font-weight:bold';
  const SUITE_STYLE = 'color:#3b5bdb;font-weight:bold';
  const MUTED_STYLE = 'color:#5d6b83';

  /**
   * Запускает один тест с защитой от зависания.
   * @param {{name: string, fn: Function}} test тест
   * @param {number} timeoutMs лимит времени
   * @returns {Promise<void>}
   */
  function runTestWithTimeout(test, timeoutMs = 5000) {
    return Promise.race([
      Promise.resolve().then(() => test.fn()),
      new Promise((resolve, reject) => {
        setTimeout(() => reject(new Error(`Тест не завершился за ${timeoutMs} мс`)), timeoutMs);
      }),
    ]);
  }

  /**
   * Выводит сводку в блок #test-summary.
   * @param {{passed: number, failed: number, total: number, failures: string[]}} summary итоги
   * @returns {void}
   */
  function renderSummary(summary) {
    if (!hasDom) return;
    const container = document.getElementById('test-summary');
    if (!container) return;

    const failureList = summary.failures.length
      ? `<ul class="result-list">${summary.failures.map((name) => `<li>${tasks.escapeHtml(name)}</li>`).join('')}</ul>`
      : '<p class="output__hint">Все проверки пройдены.</p>';

    container.classList.remove('is-loading');
    container.classList.add(summary.failed === 0 ? 'is-success' : 'is-error');
    container.innerHTML = `
      <p class="result-caption">
        Тестов: ${summary.total} · пройдено: ${summary.passed} · провалено: ${summary.failed}
      </p>
      ${failureList}
      <p class="output__hint">Подробный отчёт — в консоли разработчика (F12 → Console).</p>`;
  }

  /**
   * Запускает все зарегистрированные тесты.
   * @returns {Promise<{passed: number, failed: number, total: number}>}
   */
  async function runAll() {
    let passed = 0;
    let failed = 0;
    let total = 0;
    const failures = [];

    console.log('%c🧪 ПР14 · Тесты Fetch API', 'color:#0f9d8a;font-size:15px;font-weight:bold');
    console.log(`%cЗапуск: ${new Date().toLocaleTimeString('ru-RU')}`, MUTED_STYLE);

    for (const suite of suites) {
      console.log(`%c▶ ${suite.name}`, SUITE_STYLE);

      for (const test of suite.tests) {
        total += 1;

        try {
          await runTestWithTimeout(test);
          passed += 1;
          console.log(`%c✅ PASS%c ${test.name}`, PASS_STYLE, '');
        } catch (error) {
          failed += 1;
          failures.push(`${suite.name} → ${test.name}`);
          console.error(`%c❌ FAIL%c ${test.name}`, FAIL_STYLE, '');
          console.error(`   ${error && error.name ? error.name : 'Error'}: ${error && error.message ? error.message : error}`);
        }
      }
    }

    const summary = { passed, failed, total, failures };

    console.log(
      `%cИтог: ${passed}/${total} пройдено, ${failed} провалено`,
      failed === 0 ? PASS_STYLE : FAIL_STYLE
    );

    renderSummary(summary);
    return summary;
  }

  global.PR14Tests = { describe, it, runAll, assertEqual, assertTrue, assertFalse, assertThrows, assertRejects };

  /* Автозапуск после загрузки страницы. */
  function scheduleRun() {
    const button = hasDom ? document.getElementById('run-tests') : null;
    if (button) {
      button.addEventListener('click', () => {
        button.disabled = true;
        runAll().finally(() => {
          button.disabled = false;
        });
      });
    }

    setTimeout(() => {
      runAll().catch((error) => console.error('[ПР14] Ошибка раннера тестов:', error));
    }, 0);
  }

  if (typeof window !== 'undefined') {
    if (document.readyState === 'complete') {
      scheduleRun();
    } else {
      window.addEventListener('load', scheduleRun, { once: true });
    }
  } else {
    runAll();
  }
})(typeof window !== 'undefined' ? window : globalThis);
