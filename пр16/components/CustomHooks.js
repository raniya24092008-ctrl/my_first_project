import React, { useState, useEffect, useCallback } from 'react';

// ===== ЗАДАНИЕ 7: Создание кастомных хуков =====

// 7.1. Кастомный хук useLocalStorage
function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(`Ошибка чтения localStorage ключа "${key}":`, error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Ошибка записи в localStorage ключа "${key}":`, error);
    }
  }, [key, value]);

  return [value, setValue];
}

// 7.2. Кастомный хук useFetch
function useFetch(url) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Ошибка сети');
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [url]);

  return { data, loading, error };
}

// 7.3. Кастомный хук useToggle
function useToggle(initialValue = false) {
  const [value, setValue] = useState(initialValue);
  const toggle = useCallback(() => {
    setValue((prev) => !prev);
  }, []);
  return [value, toggle];
}

// 7.4. Кастомный хук useDebounce
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// 7.5. Кастомный хук useWindowSize
function useWindowSize() {
  const [size, setSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  useEffect(() => {
    const handleResize = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return size;
}

// ===== Компоненты, использующие кастомные хуки =====

// Компонент для useLocalStorage
function LocalStorageDemo() {
  const [name, setName] = useLocalStorage('username', '');

  return (
    <div id="custom-localstorage" style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>useLocalStorage</h3>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Введите имя (сохранится в localStorage)"
      />
      <div>Текущее имя: {name}</div>
      <button onClick={() => setName('')}>Очистить</button>
    </div>
  );
}

// Компонент для useFetch
function FetchDemo() {
  const { data, loading, error } = useFetch('https://jsonplaceholder.typicode.com/users');

  return (
    <div id="custom-fetch" style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>useFetch</h3>
      {loading && <div>Загрузка пользователей...</div>}
      {error && <div style={{ color: 'red' }}>Ошибка: {error}</div>}
      {data && (
        <div>
          <h4>Пользователи:</h4>
          <ul>
            {data.slice(0, 3).map((user) => (
              <li key={user.id}>
                {user.name} ({user.email})
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Компонент для useToggle
function ToggleDemo() {
  const [isVisible, toggleVisible] = useToggle(false);

  return (
    <div id="custom-toggle" style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>useToggle</h3>
      <button onClick={toggleVisible}>{isVisible ? 'Скрыть' : 'Показать'}</button>
      {isVisible && (
        <div style={{ marginTop: '10px', padding: '10px', background: '#f0fefe' }}>
          Секретный контент
        </div>
      )}
    </div>
  );
}

// Компонент для useDebounce
function DebounceDemo() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 500);
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (debouncedSearch) {
      // Имитация
      const mockResults = [
        `Результат 1 для "${debouncedSearch}"`,
        `Результат 2 для "${debouncedSearch}"`,
        `Результат 3 для "${debouncedSearch}"`,
      ];
      setResults(mockResults);
    } else {
      setResults([]);
    }
  }, [debouncedSearch]);

  return (
    <div id="custom-debounce" style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>useDebounce</h3>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Поиск (с debounce 500ms)"
      />
      <div>Текущий поиск: {search}</div>
      <div>Debounced поиск: {debouncedSearch}</div>
      {results.length > 0 && (
        <div>
          <h4>Результаты:</h4>
          <ul>
            {results.map((result, index) => (
              <li key={index}>{result}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Компонент для useWindowSize
function WindowSizeDemo() {
  const { width, height } = useWindowSize();

  return (
    <div id="custom-windowsize" style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>useWindowSize</h3>
      <div>Ширина окна: {width}px</div>
      <div>Высота окна: {height}px</div>
    </div>
  );
}

// Основной компонент раздела
function CustomHooks() {
  return (
    <div style={{ padding: '20px', border: '2px solid purple', margin: '10px' }}>
      <h2>Кастомные хуки</h2>
      <p>Создайте и используйте собственные хуки для повторного использования логики</p>
      <div>
        <h3>Задание 7: Создание кастомных хуков</h3>
        <LocalStorageDemo />
        <FetchDemo />
        <ToggleDemo />
        <DebounceDemo />
        <WindowSizeDemo />
      </div>
    </div>
  );
}

export default CustomHooks;