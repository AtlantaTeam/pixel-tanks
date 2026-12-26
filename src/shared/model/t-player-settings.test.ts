import { expectTypeOf, it } from 'vitest';
import type { TMusicChoice, TPlayerSettingsPatch } from './index';

it('частичное обновление настроек не меняет версию записи', () => {
    expectTypeOf<{ locale: 'en' }>().toMatchTypeOf<TPlayerSettingsPatch>();
    expectTypeOf<{ locale: 'fr' }>().not.toMatchTypeOf<TPlayerSettingsPatch>();
    expectTypeOf<TPlayerSettingsPatch>().not.toHaveProperty('version');
});

it('выбор локальной музыки в аккаунте не содержит идентификатор файла', () => {
    expectTypeOf<'local'>().toMatchTypeOf<TMusicChoice>();
    expectTypeOf<'мой-файл.mp3'>().not.toMatchTypeOf<TMusicChoice>();
});
