import React, { Component } from 'react';
import './LifecycleComponents.css';

// ЗАДАНИЕ 5: Методы жизненного цикла

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');

  return `${minutes}:${seconds}`;
}

// 5.1. Создайте классовый компонент Timer
// Отображает секундомер с кнопками старт/стоп/сброс
// Используйте componentDidMount, componentWillUnmount

export class Timer extends Component {
  constructor(props) {
    super(props);

    this.state = {
      seconds: 0,
      isRunning: false,
    };

    this.intervalId = null;
    this.initialTitle = document.title;

    this.tick = this.tick.bind(this);
    this.start = this.start.bind(this);
    this.stop = this.stop.bind(this);
    this.reset = this.reset.bind(this);
  }

  componentDidMount() {
    // Интервал создаётся по кнопке «Старт», поэтому в момент монтирования
    // только подготавливаю поле для идентификатора таймера.
    this.intervalId = null;
  }

  componentDidUpdate(previousProps, previousState) {
    const secondsChanged = previousState.seconds !== this.state.seconds;
    const runningChanged = previousState.isRunning !== this.state.isRunning;

    if (secondsChanged || runningChanged) {
      document.title = this.state.isRunning
        ? `Таймер: ${formatTime(this.state.seconds)}`
        : this.initialTitle;
    }
  }

  componentWillUnmount() {
    // Обязательная очистка: иначе интервал продолжит работать после удаления компонента.
    this.clearTimer();
    document.title = this.initialTitle;
  }

  tick() {
    this.setState((previousState) => ({ seconds: previousState.seconds + 1 }));
  }

  clearTimer() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  start() {
    if (this.intervalId) return;

    this.intervalId = setInterval(this.tick, 1000);
    this.setState({ isRunning: true });
  }

  stop() {
    this.clearTimer();
    this.setState({ isRunning: false });
  }

  reset() {
    this.clearTimer();
    this.setState({ seconds: 0, isRunning: false });
  }

  render() {
    const { seconds, isRunning } = this.state;

    return (
      <div className="timer">
        <div className="timer__display" aria-live="polite">
          {formatTime(seconds)}
        </div>

        <div className="timer__actions">
          <button
            type="button"
            className="control-btn control-btn--primary"
            onClick={this.start}
            disabled={isRunning}
          >
            Старт
          </button>
          <button
            type="button"
            className="control-btn"
            onClick={this.stop}
            disabled={!isRunning}
          >
            Стоп
          </button>
          <button type="button" className="control-btn" onClick={this.reset}>
            Сброс
          </button>
        </div>

        <p className="timer__hint">
          Статус: {isRunning ? 'идёт отсчёт' : 'остановлен'}. При размонтировании компонента
          интервал очищается в componentWillUnmount.
        </p>
      </div>
    );
  }
}

// 5.2. Создайте компонент WindowSizeTracker
// Отображает текущий размер окна браузера
// Используйте componentDidMount и componentWillUnmount для добавления/удаления слушателя

export class WindowSizeTracker extends Component {
  constructor(props) {
    super(props);

    this.state = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    this.handleResize = this.handleResize.bind(this);
  }

  componentDidMount() {
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.handleResize);
  }

  handleResize() {
    this.setState({
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }

  render() {
    const { width, height } = this.state;

    return (
      <div className="window-size">
        <div className="window-size__value">
          {width} × {height}
        </div>
        <p className="window-size__caption">пикселей, обновите размер окна</p>
        <div className="window-size__bar" aria-hidden="true">
          <span className="window-size__bar-fill" style={{ width: `${Math.min(width / 19, 100)}%` }} />
        </div>
      </div>
    );
  }
}

// 5.3. Создайте компонент DataFetcher
// Загружает данные с API при монтировании и обновлении props
// Используйте componentDidMount и componentDidUpdate

export class DataFetcher extends Component {
  constructor(props) {
    super(props);

    this.state = {
      data: null,
      loading: false,
      error: null,
    };

    this.controller = null;
    this.loadData = this.loadData.bind(this);
  }

  componentDidMount() {
    this.loadData();
  }

  componentDidUpdate(previousProps) {
    if (previousProps.userId !== this.props.userId) {
      this.loadData();
    }
  }

  componentWillUnmount() {
    if (this.controller) {
      this.controller.abort();
    }
  }

  async loadData() {
    const { userId } = this.props;

    if (this.controller) {
      this.controller.abort();
    }

    this.controller = new AbortController();
    this.setState({ loading: true, error: null });

    try {
      const response = await fetch(`https://jsonplaceholder.typicode.com/users/${userId}`, {
        signal: this.controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Сервер ответил кодом ${response.status}`);
      }

      const data = await response.json();
      this.setState({ data, loading: false });
    } catch (error) {
      if (error.name === 'AbortError') return;

      this.setState({
        error: error.message || 'Не удалось загрузить данные',
        loading: false,
      });
    }
  }

  render() {
    const { data, loading, error } = this.state;

    if (loading) {
      return <p className="fetch-state fetch-state--loading">Загрузка данных пользователя…</p>;
    }

    if (error) {
      return (
        <div className="fetch-state fetch-state--error">
          <p>Ошибка загрузки: {error}</p>
          <button type="button" className="control-btn" onClick={this.loadData}>
            Повторить запрос
          </button>
        </div>
      );
    }

    if (!data) {
      return <p className="fetch-state">Данных пока нет.</p>;
    }

    return (
      <div className="data-fetcher">
        <p className="data-fetcher__row">
          <span>Имя</span>
          <strong>{data.name}</strong>
        </p>
        <p className="data-fetcher__row">
          <span>Email</span>
          <strong>{data.email}</strong>
        </p>
        <p className="data-fetcher__row">
          <span>Город</span>
          <strong>{data.address && data.address.city}</strong>
        </p>
        <p className="data-fetcher__row">
          <span>Компания</span>
          <strong>{data.company && data.company.name}</strong>
        </p>
        <p className="data-fetcher__hint">
          Данные пришли с jsonplaceholder.typicode.com при монтировании компонента.
        </p>
      </div>
    );
  }
}