import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE, requestLocale } from '@/shared/lib/i18n';

export async function getRequestLocale() {
    const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
    return requestLocale(jar.get(LOCALE_COOKIE)?.value, requestHeaders.get('accept-language'));
}
