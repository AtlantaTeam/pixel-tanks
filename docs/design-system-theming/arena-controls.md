# Панели арены

Публичный импорт из `@/shared/ui`. Примеры с живыми состояниями на `/design-system#armor-kit` и в `src/views/design-system/armor-kit.tsx`.

На ближайшем контейнере `className="battle-theme"` и `data-sky="night"` (также day и sunset). У дочернего блока можно поставить `data-metal="enemy"` для фиолетового или `data-metal="gold"` для золотого. Синяя сталь, клёпки и акцент наследуются от общей палитры арены. Классика подключается отдельно.

- ArmorWindow принимает header и children. Внутренность прокручивается, шапка остаётся на месте.
- ArmorDialog принимает open, title, closeLabel, onDismiss и при необходимости tools. Внутри нативный dialog, заголовок, крестик и ArmorWindow. Escape и фон закрывают верхний слой.
- ArmorButton по умолчанию стальная. variant="primary" для действия, variant="accent" для акцента. Размеры sm, md, icon. Работают disabled, aria-pressed, loading. Для Link те же классы даёт armorButtonClass(variant,size).
- ArmorSelect получает options, label, value, onChange. Работает стрелками. ArmorSwitch имеет label, sublabel, checked, onChange и disabled.
- ArmorSlider получает числовое value, min, max и onChange обычного input. Используйте связанный label или aria-label.
- ArmorList ждёт li. Активную строку отмечает data-selected или кнопка с aria-pressed. Для пустого набора передайте empty. ArmorLoader выводит индикацию и объявляет children как статус.

## Пример использования

Для экрана с собственным маршрутом подойдёт ArmorWindow. Для окна поверх игры — ArmorDialog с локальным состоянием открытия. Передавайте готовые подписи на языке экрана из соседнего словаря. Изменения формы применяйте через её обработчики, компоненты не читают профиль и не сохраняют данные.

```tsx
'use client';

import { useState } from 'react';
import { ArmorButton, ArmorDialog, ArmorSwitch } from '@/shared/ui';

type TProps = {
    title: string;
    close: string;
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
};

export function CrewSettings({ title, close, label, checked, onChange }: TProps) {
    const [open, setOpen] = useState(false);
    return (
        <section className="battle-theme" data-sky="night">
            <ArmorButton aria-haspopup="dialog" onClick={() => setOpen(true)}>
                {title}
            </ArmorButton>
            <ArmorDialog
                open={open}
                title={title}
                closeLabel={close}
                onDismiss={() => setOpen(false)}
            >
                <ArmorSwitch label={label} checked={checked} onChange={onChange} />
            </ArmorDialog>
        </section>
    );
}
```

Материалы и фокус описаны в `src/app/battle.css`, детали — в `src/app/armor-controls.css`. Кнопке в виде одной иконки нужен `aria-label`. Для ссылки оставьте `Link` и примените `armorButtonClass()`, чтобы работали открытие в новой вкладке и клавиатура.
