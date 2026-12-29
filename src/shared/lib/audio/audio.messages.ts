export type TMusicMessage = Readonly<Record<'ru' | 'en', string>>;

export const AUDIO_TEXT = {
    prompt: { ru: 'нажми — играет музыка', en: 'tap to play music' },
    iphone: {
        ru: 'на iPhone проверь бесшумный переключатель сбоку',
        en: 'on iPhone, check the silent switch on the side',
    },
    promptNote: {
        ru: 'Звук включается после первого клика, касания или нажатия клавиши. На iPhone проверь бесшумный переключатель сбоку.',
        en: 'Sound starts with the first click, tap or key press. On iPhone, check the silent switch on the side.',
    },
    restoreError: {
        ru: 'Браузер не открыл сохранённые файлы. Выберите их ещё раз.',
        en: 'Your browser could not open the saved files. Please select them again.',
    },
    saveError: {
        ru: 'Браузер не сохранил файлы. Они доступны до закрытия страницы.',
        en: 'Your browser could not save the files. They are available until you close this page.',
    },
    clearError: {
        ru: 'Не удалось очистить хранилище браузера.',
        en: 'Could not clear the browser storage.',
    },
    retry: {
        ru: 'Нажмите «Послушать» ещё раз или выберите другой файл.',
        en: 'Press Listen again or choose another file.',
    },
    unavailable: {
        ru: 'Трек недоступен. Попробуйте ещё раз или выберите другой.',
        en: 'Track unavailable. Try again or choose another one.',
    },
} satisfies Record<string, TMusicMessage>;
