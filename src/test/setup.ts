import '@testing-library/jest-dom/vitest';

// Русскоязычные сценарии интерфейса задают язык явно. happy-dom без настройки
// сообщает en-US. Тесты автоопределения подставляют свои списки языков.
if (typeof window !== 'undefined') {
    Object.defineProperty(window.navigator, 'languages', {
        configurable: true,
        get: () => ['ru-RU'],
    });
}
