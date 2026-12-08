import React, { Component } from 'react';
import './StatefulComponents.css';

// ЗАДАНИЕ 3: Классовые компоненты с состоянием

// 3.1. Создайте классовый компонент Counter
// Должен отображать счетчик и кнопки для увеличения/уменьшения

export class Counter extends Component {
  constructor(props) {
    super(props);

    this.state = {
      count: props.initialValue || 0,
    };

    this.increment = this.increment.bind(this);
    this.decrement = this.decrement.bind(this);
    this.reset = this.reset.bind(this);
  }

  increment() {
    this.setState((previousState) => ({ count: previousState.count + 1 }));
  }

  decrement() {
    this.setState((previousState) => ({ count: previousState.count - 1 }));
  }

  reset() {
    this.setState({ count: 0 });
  }

  render() {
    const { count } = this.state;

    return (
      <div className="counter">
        <div className="counter__display" aria-live="polite">
          <span className="counter__value">{count}</span>
          <span className="counter__caption">текущее значение</span>
        </div>

        <div className="counter__actions">
          <button
            type="button"
            className="control-btn control-btn--square"
            onClick={this.decrement}
            aria-label="Уменьшить на один"
          >
            −
          </button>
          <button
            type="button"
            className="control-btn control-btn--square"
            onClick={this.increment}
            aria-label="Увеличить на один"
          >
            +
          </button>
          <button type="button" className="control-btn" onClick={this.reset}>
            Сброс
          </button>
        </div>
      </div>
    );
  }
}

// 3.2. Создайте классовый компонент LoginForm
// Должен содержать поля email и password, кнопку отправки
// и отображать ошибки валидации

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class LoginForm extends Component {
  constructor(props) {
    super(props);

    this.state = {
      email: 'raniya24092008@gmail.com',
      password: '',
      errors: {},
      successMessage: '',
    };

    this.handleChange = this.handleChange.bind(this);
    this.handleSubmit = this.handleSubmit.bind(this);
  }

  handleChange(event) {
    const { name, value } = event.target;

    this.setState((previousState) => ({
      [name]: value,
      errors: { ...previousState.errors, [name]: undefined },
      successMessage: '',
    }));
  }

  validate() {
    const { email, password } = this.state;
    const errors = {};

    if (!email.trim()) {
      errors.email = 'Введите email';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'Некорректный email: нужен формат name@example.com';
    }

    if (!password) {
      errors.password = 'Введите пароль';
    } else if (password.length < 6) {
      errors.password = 'Пароль должен содержать минимум 6 символов';
    }

    return errors;
  }

  handleSubmit(event) {
    event.preventDefault();

    const errors = this.validate();

    if (Object.keys(errors).length > 0) {
      this.setState({ errors, successMessage: '' });
      return;
    }

    this.setState({
      errors: {},
      successMessage: `Вход выполнен для ${this.state.email.trim()}`,
      password: '',
    });
  }

  render() {
    const { email, password, errors, successMessage } = this.state;

    return (
      <form className="login-form" onSubmit={this.handleSubmit} noValidate>
        <div className="form-field">
          <label className="form-field__label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            className={`form-field__input ${errors.email ? 'form-field__input--invalid' : ''}`}
            type="email"
            name="email"
            value={email}
            onChange={this.handleChange}
            placeholder="name@example.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <span className="form-field__error">{errors.email}</span>}
        </div>

        <div className="form-field">
          <label className="form-field__label" htmlFor="login-password">
            Пароль
          </label>
          <input
            id="login-password"
            className={`form-field__input ${errors.password ? 'form-field__input--invalid' : ''}`}
            type="password"
            name="password"
            value={password}
            onChange={this.handleChange}
            placeholder="Минимум 6 символов"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && <span className="form-field__error">{errors.password}</span>}
        </div>

        <button type="submit" className="control-btn control-btn--primary control-btn--wide">
          Войти
        </button>

        {successMessage && <p className="login-form__success">{successMessage}</p>}
      </form>
    );
  }
}

// 3.3. Создайте классовый компонент ColorPicker
// Позволяет выбирать цвет из предустановленных вариантов
// и показывает выбранный цвет

const COLORS = [
  { name: 'Индиго', value: '#4f46e5' },
  { name: 'Бирюзовый', value: '#0d9488' },
  { name: 'Оранжевый', value: '#ea580c' },
  { name: 'Розовый', value: '#db2777' },
  { name: 'Зелёный', value: '#16a34a' },
  { name: 'Графит', value: '#334155' },
];

export class ColorPicker extends Component {
  constructor(props) {
    super(props);

    this.state = {
      selectedColor: COLORS[0],
    };

    this.selectColor = this.selectColor.bind(this);
  }

  selectColor(color) {
    this.setState({ selectedColor: color });
  }

  render() {
    const { selectedColor } = this.state;

    return (
      <div className="color-picker">
        <div className="color-picker__variants">
          {COLORS.map((color) => {
            const isSelected = color.value === selectedColor.value;

            return (
              <button
                key={color.value}
                type="button"
                className={`color-picker__swatch ${isSelected ? 'color-picker__swatch--active' : ''}`}
                style={{ backgroundColor: color.value }}
                onClick={() => this.selectColor(color)}
                aria-label={`Выбрать цвет ${color.name}`}
                aria-pressed={isSelected}
                title={color.name}
              />
            );
          })}
        </div>

        <div
          className="color-picker__preview"
          style={{ backgroundColor: selectedColor.value }}
        >
          <span className="color-picker__preview-name">{selectedColor.name}</span>
          <span className="color-picker__preview-value">{selectedColor.value}</span>
        </div>
      </div>
    );
  }
}

// ЗАДАНИЕ 4: Обработка событий и формы

// 4.1. Создайте классовый компонент TodoList
// Добавление, удаление и отметка выполнения задач

export class TodoList extends Component {
  constructor(props) {
    super(props);

    this.state = {
      inputValue: '',
      todos: [
        { id: 1, text: 'Повторить props и state', completed: true },
        { id: 2, text: 'Сдать практическую работу №15', completed: false },
      ],
    };

    this.nextId = 3;

    this.handleChange = this.handleChange.bind(this);
    this.addTodo = this.addTodo.bind(this);
    this.toggleTodo = this.toggleTodo.bind(this);
    this.removeTodo = this.removeTodo.bind(this);
  }

  handleChange(event) {
    this.setState({ inputValue: event.target.value });
  }

  addTodo(event) {
    event.preventDefault();

    const text = this.state.inputValue.trim();
    if (!text) return;

    this.setState((previousState) => ({
      todos: [...previousState.todos, { id: this.nextId, text, completed: false }],
      inputValue: '',
    }));

    this.nextId += 1;
  }

  toggleTodo(id) {
    this.setState((previousState) => ({
      todos: previousState.todos.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      ),
    }));
  }

  removeTodo(id) {
    this.setState((previousState) => ({
      todos: previousState.todos.filter((todo) => todo.id !== id),
    }));
  }

  render() {
    const { todos, inputValue } = this.state;
    const doneCount = todos.filter((todo) => todo.completed).length;

    return (
      <div className="todo">
        <form className="todo__form" onSubmit={this.addTodo}>
          <input
            className="todo__input"
            type="text"
            value={inputValue}
            onChange={this.handleChange}
            placeholder="Новая задача"
            aria-label="Новая задача"
          />
          <button type="submit" className="control-btn control-btn--primary">
            Добавить
          </button>
        </form>

        <p className="todo__summary">
          {`Выполнено ${doneCount} из ${todos.length}`}
        </p>

        {todos.length === 0 ? (
          <p className="todo__empty">Список пуст — добавьте первую задачу.</p>
        ) : (
          <ul className="todo__list">
            {todos.map((todo) => (
              <li key={todo.id} className={`todo__item ${todo.completed ? 'todo__item--done' : ''}`}>
                <label className="todo__label">
                  <input
                    className="todo__checkbox"
                    type="checkbox"
                    checked={todo.completed}
                    onChange={() => this.toggleTodo(todo.id)}
                  />
                  <span className="todo__text">{todo.text}</span>
                </label>

                <button
                  type="button"
                  className="todo__delete"
                  onClick={() => this.removeTodo(todo.id)}
                  aria-label={`Удалить задачу «${todo.text}»`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
}

// 4.2. Создайте классовый компонент SearchBox
// Поле поиска с отображением результатов и очисткой

const SEARCH_ITEMS = [
  { id: 1, title: 'Компонент', description: 'Функция или класс, который возвращает JSX.' },
  { id: 2, title: 'Props', description: 'Входные данные компонента, доступны только для чтения.' },
  { id: 3, title: 'State', description: 'Внутреннее изменяемое состояние компонента.' },
  { id: 4, title: 'Хуки', description: 'Функции useState, useEffect и другие для функциональных компонентов.' },
  { id: 5, title: 'Контекст', description: 'Способ передать данные через дерево компонентов без props.' },
  { id: 6, title: 'Жизненный цикл', description: 'Методы componentDidMount, componentDidUpdate, componentWillUnmount.' },
];

export class SearchBox extends Component {
  constructor(props) {
    super(props);

    this.state = {
      query: '',
    };

    this.handleChange = this.handleChange.bind(this);
    this.clearSearch = this.clearSearch.bind(this);
  }

  handleChange(event) {
    this.setState({ query: event.target.value });
  }

  clearSearch() {
    this.setState({ query: '' });
  }

  render() {
    const { query } = this.state;
    const normalizedQuery = query.trim().toLowerCase();
    const results = SEARCH_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery)
    );

    return (
      <div className="search-box">
        <div className="search-box__field">
          <input
            className="search-box__input"
            type="search"
            value={query}
            onChange={this.handleChange}
            placeholder="Например: state"
            aria-label="Поиск по терминам React"
          />
          <button
            type="button"
            className="control-btn"
            onClick={this.clearSearch}
            disabled={!query}
          >
            Очистить
          </button>
        </div>

        <p className="search-box__count">
          {`Найдено: ${results.length} из ${SEARCH_ITEMS.length}`}
        </p>

        {results.length === 0 ? (
          <p className="search-box__empty">По запросу «{query}» ничего не найдено.</p>
        ) : (
          <ul className="search-box__list">
            {results.map((item) => (
              <li key={item.id} className="search-box__item">
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
}