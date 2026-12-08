import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import './HooksComponents.css';

// ЗАДАНИЕ 6: Хуки useState и useEffect

// 6.1. Создайте функциональный компонент CounterWithHooks
// Аналог классового Counter, но с использованием useState

export function CounterWithHooks() {
  const [count, setCount] = useState(0);

  return (
    <div className="hooked-counter">
      <div className="hooked-counter__display" aria-live="polite">
        {count}
      </div>

      <div className="hooked-counter__actions">
        <button
          type="button"
          className="control-btn control-btn--square"
          onClick={() => setCount((previous) => previous - 1)}
          aria-label="Уменьшить на один"
        >
          −
        </button>
        <button
          type="button"
          className="control-btn control-btn--square"
          onClick={() => setCount((previous) => previous + 1)}
          aria-label="Увеличить на один"
        >
          +
        </button>
        <button type="button" className="control-btn" onClick={() => setCount(0)}>
          Сброс
        </button>
      </div>
    </div>
  );
}

// 6.2. Создайте компонент UserProfile с использованием useState
// Форма редактирования профиля пользователя

const INITIAL_PROFILE = {
  name: 'Рания',
  email: 'raniya24092008@gmail.com',
  age: 18,
  about: 'Изучаю React и собираю портфолио учебных проектов.',
};

export function UserProfile() {
  const [profile, setProfile] = useState(INITIAL_PROFILE);
  const [draft, setDraft] = useState(INITIAL_PROFILE);
  const [notice, setNotice] = useState('');
  const [invalidFields, setInvalidFields] = useState([]);

  function handleChange(event) {
    const { name, value } = event.target;

    setDraft((previous) => ({ ...previous, [name]: value }));
    setNotice('');
  }

  function handleSubmit(event) {
    event.preventDefault();

    const errors = [];
    if (!draft.name.trim()) errors.push('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) errors.push('email');
    if (!draft.age || Number(draft.age) < 1 || Number(draft.age) > 120) errors.push('age');

    setInvalidFields(errors);

    if (errors.length > 0) {
      setNotice('Проверьте выделенные поля и попробуйте снова.');
      return;
    }

    setProfile({ ...draft, age: Number(draft.age) });
    setNotice('Профиль сохранён.');
  }

  function handleCancel() {
    setDraft(profile);
    setInvalidFields([]);
    setNotice('Изменения отменены.');
  }

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="user-profile">
      <div className="user-profile__preview">
        <div className="user-profile__avatar" aria-hidden="true">
          {initials}
        </div>
        <div>
          <h4 className="user-profile__name">{profile.name}</h4>
          <p className="user-profile__meta">
            {profile.email} · {profile.age} лет
          </p>
          <p className="user-profile__about">{profile.about}</p>
        </div>
      </div>

      <form className="user-profile__form" onSubmit={handleSubmit} noValidate>
        <label className="form-field">
          <span className="form-field__label">Имя</span>
          <input
            className={`form-field__input ${
              invalidFields.includes('name') ? 'form-field__input--invalid' : ''
            }`}
            type="text"
            name="name"
            value={draft.name}
            onChange={handleChange}
          />
        </label>

        <label className="form-field">
          <span className="form-field__label">Email</span>
          <input
            className={`form-field__input ${
              invalidFields.includes('email') ? 'form-field__input--invalid' : ''
            }`}
            type="email"
            name="email"
            value={draft.email}
            onChange={handleChange}
          />
        </label>

        <label className="form-field">
          <span className="form-field__label">Возраст</span>
          <input
            className={`form-field__input ${
              invalidFields.includes('age') ? 'form-field__input--invalid' : ''
            }`}
            type="number"
            name="age"
            min="1"
            max="120"
            value={draft.age}
            onChange={handleChange}
          />
        </label>

        <label className="form-field">
          <span className="form-field__label">О себе</span>
          <textarea
            className="form-field__input form-field__input--textarea"
            name="about"
            rows="2"
            value={draft.about}
            onChange={handleChange}
          />
        </label>

        <div className="user-profile__actions">
          <button type="submit" className="control-btn control-btn--primary">
            Сохранить
          </button>
          <button type="button" className="control-btn" onClick={handleCancel}>
            Отменить
          </button>
        </div>

        {notice && <p className="user-profile__notice">{notice}</p>}
      </form>
    </div>
  );
}

// 6.3. Создайте компонент EffectDemo с использованием useEffect
// Демонстрирует разные варианты использования useEffect

function EffectChild() {
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setTicks((previous) => previous + 1);
    }, 1000);

    // cleanup: очищаем интервал при размонтировании дочернего компонента
    return () => clearInterval(intervalId);
  }, []);

  return <p className="effect-demo__child">Дочерний компонент живёт {ticks} с</p>;
}

export function EffectDemo() {
  const [mountedAt, setMountedAt] = useState('ещё не смонтирован');
  const [count, setCount] = useState(0);
  const [countEffectRuns, setCountEffectRuns] = useState(0);
  const [childVisible, setChildVisible] = useState(true);

  // 1) useEffect с пустым массивом зависимостей — только при монтировании
  useEffect(() => {
    setMountedAt(new Date().toLocaleTimeString('ru-RU'));
  }, []);

  // 2) useEffect с зависимостью count — при каждом изменении счётчика
  useEffect(() => {
    setCountEffectRuns((previous) => previous + 1);
  }, [count]);

  return (
    <div className="effect-demo">
      <ul className="effect-demo__list">
        <li>
          <strong>При монтировании:</strong> компонент смонтирован в {mountedAt}
        </li>
        <li>
          <strong>По зависимости [count]:</strong> эффект срабатывал {countEffectRuns} раз
        </li>
        <li>
          <strong>С cleanup:</strong> интервал дочернего компонента очищается при удалении
        </li>
      </ul>

      <div className="effect-demo__row">
        <button
          type="button"
          className="control-btn control-btn--primary"
          onClick={() => setCount((previous) => previous + 1)}
        >
          count = {count}
        </button>
        <button
          type="button"
          className="control-btn"
          onClick={() => setChildVisible((previous) => !previous)}
        >
          {childVisible ? 'Размонтировать дочерний' : 'Смонтировать дочерний'}
        </button>
      </div>

      {childVisible && <EffectChild />}
    </div>
  );
}

// ЗАДАНИЕ 7: Кастомные хуки и useContext

// 7.1. Создайте кастомный хук useLocalStorage
// Для синхронизации состояния с localStorage

export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value) => {
      setStoredValue((previous) => {
        const nextValue = value instanceof Function ? value(previous) : value;

        try {
          window.localStorage.setItem(key, JSON.stringify(nextValue));
        } catch (error) {
          // localStorage может быть недоступен (приватный режим, лимит квоты)
        }

        return nextValue;
      });
    },
    [key]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(storedValue));
    } catch (error) {
      // молча пропускаем ошибки записи
    }
  }, [key, storedValue]);

  return [storedValue, setValue];
}

export function LocalStorageDemo() {
  const [note, setNote] = useLocalStorage('pr15-note', '');
  const [visits, setVisits] = useLocalStorage('pr15-visits', 0);

  return (
    <div className="local-storage">
      <label className="form-field">
        <span className="form-field__label">Заметка (сохраняется в localStorage)</span>
        <textarea
          className="form-field__input form-field__input--textarea"
          rows="2"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Напишите что-нибудь и перезагрузите страницу"
        />
      </label>

      <div className="local-storage__row">
        <span className="local-storage__counter">Сохранённых нажатий: {visits}</span>
        <button
          type="button"
          className="control-btn"
          onClick={() => setVisits((previous) => previous + 1)}
        >
          +1
        </button>
        <button type="button" className="control-btn" onClick={() => setVisits(0)}>
          Сбросить
        </button>
      </div>

      <p className="local-storage__hint">
        Значения переживают перезагрузку страницы: ключи pr15-note и pr15-visits.
      </p>
    </div>
  );
}

// 7.2. Создайте кастомный хук useFetch
// Для выполнения HTTP запросов

export function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isCancelled = false;

    async function load() {
      setState({ data: null, loading: true, error: null });

      try {
        const response = await fetch(url, { signal: controller.signal });

        if (!response.ok) {
          throw new Error(`Ошибка запроса: ${response.status}`);
        }

        const data = await response.json();

        if (!isCancelled) {
          setState({ data, loading: false, error: null });
        }
      } catch (error) {
        if (error.name === 'AbortError') return;

        if (!isCancelled) {
          setState({
            data: null,
            loading: false,
            error: error.message || 'Не удалось выполнить запрос',
          });
        }
      }
    }

    load();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [url, reloadKey]);

  const refetch = useCallback(() => setReloadKey((previous) => previous + 1), []);

  return { ...state, refetch };
}

export function FetchDemo() {
  const { data, loading, error, refetch } = useFetch(
    'https://jsonplaceholder.typicode.com/users/2'
  );

  return (
    <div className="fetch-demo">
      {loading && <p className="fetch-demo__state">Загрузка…</p>}

      {error && <p className="fetch-demo__state fetch-demo__state--error">Ошибка: {error}</p>}

      {data && (
        <div className="fetch-demo__card">
          <strong>{data.name}</strong>
          <span>{data.email}</span>
          <span>{data.address && data.address.city}</span>
        </div>
      )}

      <button type="button" className="control-btn" onClick={refetch}>
        Загрузить заново
      </button>
    </div>
  );
}

// 7.3. Создайте компонент ThemeToggle с использованием useContext
// Переключение между светлой и темной темой

// Создайте Context для темы

export const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useLocalStorage('pr15-theme', 'light');

  useEffect(() => {
    document.body.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((previous) => (previous === 'light' ? 'dark' : 'light'));
  }, [setTheme]);

  const contextValue = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label="Переключить тему"
      aria-pressed={isDark}
      title="Переключить тему"
    >
      <span className="theme-toggle__track" aria-hidden="true">
        <span className={`theme-toggle__thumb ${isDark ? 'theme-toggle__thumb--dark' : ''}`} />
      </span>
      <span className="theme-toggle__label">{isDark ? 'Тёмная тема' : 'Светлая тема'}</span>
    </button>
  );
}