import React from 'react';
import { ConditionalMessage, Toggle } from './basic/BasicComponents';

// Задача 5.1: тестовый стенд.
// Сами тесты лежат рядом в файле ComponentTests.test.js и запускаются командой npm test.
// Этот компонент показывает, какие сценарии покрыты тестами, и выводит пару живых примеров.

const TEST_SCENARIOS = [
  'WelcomeMessage отображает имя и возраст из props',
  'UserCard показывает email и статус «Онлайн»',
  'Button вызывает переданный onClick',
  'Card выводит заголовок и children',
  'Toggle скрывает и показывает содержимое',
  'ConditionalMessage меняет цвет и текст по статусу',
  'Counter увеличивает, уменьшает и сбрасывает state',
  'LoginForm показывает ошибки валидации и сообщение об успехе',
  'TodoList добавляет, отмечает и удаляет задачи',
  'SearchBox фильтрует список и очищает запрос',
  'Timer считает секунды (jest.useFakeTimers)',
  'ThemeToggle переключает тему через useContext',
  'DataFetcher загружает данные с замоканным fetch',
];

export function TestDashboard() {
  return (
    <div className="test-dashboard">
      <p className="test-dashboard__lead">
        Тесты написаны на Jest и React Testing Library. Запуск: <code>npm test</code>.
      </p>

      <ul className="test-dashboard__list">
        {TEST_SCENARIOS.map((scenario) => (
          <li key={scenario} className="test-dashboard__item">
            <span className="test-dashboard__badge" aria-hidden="true">
              ✓
            </span>
            {scenario}
          </li>
        ))}
      </ul>

      <div className="test-dashboard__live">
        <p className="test-dashboard__live-title">Живая проверка условного рендеринга</p>
        <Toggle label="Показать сообщение">
          <ConditionalMessage status="success">
            Этот блок появляется только после нажатия на кнопку.
          </ConditionalMessage>
        </Toggle>
      </div>
    </div>
  );
}

export default TestDashboard;
