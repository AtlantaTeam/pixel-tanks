'use client';

import { useI18n, type TMessage } from '@/shared/lib/i18n';

/** Ошибку находит сервер. После этого зритель может сменить язык без повторной проверки кода. */
export function ReplayText({ message }: { message: TMessage }) {
    return useI18n().t(message);
}
