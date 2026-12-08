import React, { useState } from 'react';
import './BasicComponents.css';

// ЗАДАНИЕ 1: Функциональный компонент с props

// 1.1. Создайте компонент WelcomeMessage, который принимает props name и age
// и отображает приветственное сообщение

const YEAR_FORMS = ['год', 'года', 'лет'];

function getYearsWord(age) {
  const lastTwo = age % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return YEAR_FORMS[2];

  const lastOne = age % 10;
  if (lastOne === 1) return YEAR_FORMS[0];
  if (lastOne >= 2 && lastOne <= 4) return YEAR_FORMS[1];
  return YEAR_FORMS[2];
}

export function WelcomeMessage({ name, age }) {
  return (
    <div className="welcome-message">
      <span className="welcome-message__badge">Приветствие</span>
      <h4 className="welcome-message__title">Привет, {name}!</h4>
      <p className="welcome-message__text">
        {age ? `Тебе ${age} ${getYearsWord(age)}. ` : ''}
        Это функциональный компонент, который получает имя и возраст через props.
      </p>
    </div>
  );
}

// 1.2. Создайте компонент UserCard, который отображает карточку пользователя
// Принимает props: user { name, email, avatar, isOnline }

export function UserCard({ user }) {
  const { name, email, avatar, isOnline } = user;
  const [imageFailed, setImageFailed] = useState(false);
  const showAvatar = Boolean(avatar) && !imageFailed;
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <article className="user-card">
      <div className="user-card__avatar-wrapper">
        {showAvatar ? (
          <img
            className="user-card__avatar"
            src={avatar}
            alt={`Аватар пользователя ${name}`}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="user-card__avatar user-card__avatar--initials" aria-hidden="true">
            {initials}
          </div>
        )}
      </div>

      <div className="user-card__info">
        <h4 className="user-card__name">{name}</h4>
        <a className="user-card__email" href={`mailto:${email}`}>
          {email}
        </a>
        <span
          className={`user-card__status ${
            isOnline ? 'user-card__status--online' : 'user-card__status--offline'
          }`}
        >
          <span className="user-card__dot" aria-hidden="true" />
          {isOnline ? 'Онлайн' : 'Не в сети'}
        </span>
      </div>
    </article>
  );
}

// 1.3. Создайте компонент Button с кастомными props
// Принимает: variant ('primary', 'secondary'), size, onClick, children

export function Button({
  variant = 'primary',
  size = 'medium',
  onClick,
  type = 'button',
  disabled = false,
  children,
}) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

// ЗАДАНИЕ 2: Работа с children и условный рендеринг

// 2.1. Создайте компонент Card, который принимает title и children
// и отображает их в стилизованной карточке

export function Card({ title, children }) {
  return (
    <section className="card">
      {title && <h4 className="card__title">{title}</h4>}
      <div className="card__body">{children}</div>
    </section>
  );
}

// 2.2. Создайте компонент Toggle, который показывает/скрывает children
// по клику на кнопку

export function Toggle({ children, label = 'Показать детали' }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="toggle">
      <Button
        variant={isOpen ? 'secondary' : 'primary'}
        size="small"
        onClick={() => setIsOpen((previous) => !previous)}
      >
        {isOpen ? 'Скрыть' : label}
      </Button>

      {isOpen && <div className="toggle__content">{children}</div>}
    </div>
  );
}

// 2.3. Создайте компонент ConditionalMessage, который показывает разное сообщение
// в зависимости от переданного статуса ('success', 'error', 'warning')

const MESSAGES = {
  success: {
    title: 'Успех',
    text: 'Данные сохранены. Статус success подсвечивает сообщение зелёным.',
  },
  error: {
    title: 'Ошибка',
    text: 'Что-то пошло не так. Статус error подсвечивает сообщение красным.',
  },
  warning: {
    title: 'Внимание',
    text: 'Изменения не сохранены. Статус warning предупреждает о риске.',
  },
};

export function ConditionalMessage({ status = 'success', title, children }) {
  const config = MESSAGES[status];

  if (!config) {
    return <div className="message message--error">Неизвестный статус: {status}</div>;
  }

  return (
    <div className={`message message--${status}`} role="status">
      <span className="message__icon" aria-hidden="true" />
      <div>
        <strong className="message__title">{title || config.title}</strong>
        <p className="message__text">{children || config.text}</p>
      </div>
    </div>
  );
}