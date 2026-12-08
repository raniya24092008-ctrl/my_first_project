import React, { useState } from 'react';
import './App.css';

import {
  WelcomeMessage,
  UserCard,
  Button,
  Card,
  Toggle,
  ConditionalMessage,
} from './components/basic/BasicComponents';
import {
  Counter,
  LoginForm,
  ColorPicker,
  TodoList,
  SearchBox,
} from './components/stateful/StatefulComponents';
import {
  Timer,
  WindowSizeTracker,
  DataFetcher,
} from './components/lifecycle/LifecycleComponents';
import {
  CounterWithHooks,
  UserProfile,
  EffectDemo,
  LocalStorageDemo,
  FetchDemo,
  ThemeToggle,
  ThemeProvider,
} from './components/hooks/HooksComponents';
import { TestDashboard } from './components/ComponentTests';

const STUDENT = {
  name: 'Рания',
  email: 'raniya24092008@gmail.com',
  age: 18,
  avatar: '',
  isOnline: true,
};

function Section({ number, title, description, children }) {
  return (
    <section className="section">
      <header className="section__header">
        <span className="section__number">{number}</span>
        <div>
          <h2 className="section__title">{title}</h2>
          {description && <p className="section__description">{description}</p>}
        </div>
      </header>

      <div className="section__body">{children}</div>
    </section>
  );
}

function Demo({ title, wide = false, children }) {
  return (
    <article className={`demo${wide ? ' demo--wide' : ''}`}>
      <h3 className="demo__title">{title}</h3>
      <div className="demo__content">{children}</div>
    </article>
  );
}

function AppContent() {
  const [userId, setUserId] = useState(1);

  return (
    <div className="app">
      <header className="app__header">
        <div>
          <p className="app__eyebrow">Практическая работа №15</p>
          <h1 className="app__title">React: создание компонентов</h1>
          <p className="app__subtitle">
            Функциональные и классовые компоненты, props, state, обработка событий, жизненный
            цикл, хуки, Context и тесты.
          </p>
        </div>

        <ThemeToggle />
      </header>

      <Section
        number="Часть 2"
        title="Базовые компоненты"
        description="Функциональные компоненты с props, children и условным рендерингом."
      >
        <Demo title="1.1 WelcomeMessage">
          <WelcomeMessage name={STUDENT.name} age={STUDENT.age} />
        </Demo>

        <Demo title="1.2 UserCard">
          <UserCard user={STUDENT} />
        </Demo>

        <Demo title="1.3 Button — варианты и размеры">
          <div className="demo__row">
            <Button variant="primary" size="small">
              Primary small
            </Button>
            <Button variant="primary" size="medium">
              Primary medium
            </Button>
          </div>
          <div className="demo__row">
            <Button variant="secondary" size="small">
              Secondary small
            </Button>
            <Button variant="secondary" size="large">
              Secondary large
            </Button>
          </div>
          <div className="demo__row">
            <Button variant="primary" onClick={() => window.alert('Кнопка нажата')}>
              С обработчиком onClick
            </Button>
            <Button variant="secondary" disabled>
              Disabled
            </Button>
          </div>
        </Demo>

        <Demo title="2.1 Card — title и children">
          <Card title="Карточка с вложенным содержимым">
            <p>Внутри Card лежит произвольный JSX: текст, кнопки, другие компоненты.</p>
            <Button variant="secondary" size="small">
              Кнопка внутри children
            </Button>
          </Card>
        </Demo>

        <Demo title="2.2 Toggle — show / hide">
          <Toggle label="Показать подсказку">
            <p>
              Этот текст отрендерен условно: пока состояние isOpen равно false, его нет в DOM.
            </p>
          </Toggle>
        </Demo>

        <Demo title="2.3 ConditionalMessage">
          <ConditionalMessage status="success" />
          <ConditionalMessage status="error" />
          <ConditionalMessage status="warning" />
        </Demo>
      </Section>

      <Section
        number="Часть 3"
        title="Компоненты с состоянием"
        description="Классовые компоненты на this.state: счётчик, форма входа, выбор цвета, задачи и поиск."
      >
        <Demo title="3.1 Counter">
          <Counter initialValue={0} />
        </Demo>

        <Demo title="3.2 LoginForm">
          <LoginForm />
        </Demo>

        <Demo title="3.3 ColorPicker">
          <ColorPicker />
        </Demo>

        <Demo title="4.1 TodoList">
          <TodoList />
        </Demo>

        <Demo title="4.2 SearchBox">
          <SearchBox />
        </Demo>
      </Section>

      <Section
        number="Часть 4"
        title="Жизненный цикл"
        description="componentDidMount, componentDidUpdate и componentWillUnmount на примере таймера, размера окна и загрузки данных."
      >
        <Demo title="5.1 Timer">
          <Timer />
        </Demo>

        <Demo title="5.2 WindowSizeTracker">
          <WindowSizeTracker />
        </Demo>

        <Demo title="5.3 DataFetcher — смена props">
          <div className="demo__row">
            {[1, 2, 3, 4].map((id) => (
              <Button
                key={id}
                variant={userId === id ? 'primary' : 'secondary'}
                size="small"
                onClick={() => setUserId(id)}
              >
                user {id}
              </Button>
            ))}
          </div>

          <DataFetcher userId={userId} />
        </Demo>
      </Section>

      <Section
        number="Часть 5"
        title="Hooks и Context"
        description="useState, useEffect, собственные хуки useLocalStorage и useFetch, а также переключение темы через useContext."
      >
        <Demo title="6.1 CounterWithHooks">
          <CounterWithHooks />
        </Demo>

        <Demo title="6.2 UserProfile">
          <UserProfile />
        </Demo>

        <Demo title="6.3 EffectDemo" wide>
          <EffectDemo />
        </Demo>

        <Demo title="7.1 useLocalStorage">
          <LocalStorageDemo />
        </Demo>

        <Demo title="7.2 useFetch">
          <FetchDemo />
        </Demo>

        <Demo title="7.3 ThemeToggle + ThemeContext">
          <p className="demo__hint">
            Сейчас тема: <strong>переключается кнопкой в шапке страницы</strong>. Значение хранится
            в localStorage и передаётся через Context.
          </p>
          <ThemeToggle />
        </Demo>
      </Section>

      <Section
        number="Часть 6"
        title="Тестирование компонентов"
        description="Jest и React Testing Library: рендеринг, клики, изменение state и условный рендеринг."
      >
        <Demo title="ComponentTests.js + ComponentTests.test.js" wide>
          <TestDashboard />
        </Demo>
      </Section>

      <footer className="app__footer">
        Практическая работа №15 · выполнила Рания · 2026
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}