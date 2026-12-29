import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE } from '@/shared/lib/i18n';

// У корневого layout нет searchParams. Для прямой ссылки на перевод даём
// ему тот же язык, что и странице, уже при выдаче первого HTML.
export function proxy(request: NextRequest) {
    const values = request.nextUrl.searchParams.getAll('lang');
    if (values.length === 1 && (values[0] === 'ru' || values[0] === 'en')) {
        request.cookies.set(LOCALE_COOKIE, values[0]);
    }
    return NextResponse.next({ request: { headers: request.headers } });
}

export const config = { matcher: [{ source: '/', has: [{ type: 'query', key: 'lang' }] }] };
