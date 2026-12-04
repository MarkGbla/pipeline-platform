import 'server-only';
import type { Actor } from '@pipeline/domain';
import { cookies } from 'next/headers';
import { getContainer } from './container';

const SESSION_COOKIES = ['__Host-authjs.session-token', 'authjs.session-token'];

/** Server components: the same session → Actor resolution the API uses (re-read from the database). */
export async function currentActor(): Promise<Actor> {
  const jar = await cookies();
  return getContainer().services.identity.actorForSessionToken(
    SESSION_COOKIES.map((n) => jar.get(n)?.value).find(Boolean),
  );
}
