import { getRequestConfig } from 'next-intl/server';

// English only for now; add locales by adding messages/<locale>.json and resolving the locale here.
export default getRequestConfig(async () => ({
  locale: 'en',
  messages: (await import('../../messages/en.json')).default,
}));
