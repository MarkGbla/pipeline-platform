import 'server-only';
import type { Actor } from '@pipeline/domain';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getContainer } from './container';

const SESSION_COOKIES = ['__Host-authjs.session-token', 'authjs.session-token'];

/** Server components: the same session → Actor resolution the API uses (re-read from the database). */
export async function currentActor(): Promise<Actor> {
  const jar = await cookies();
  return getContainer().services.identity.actorForSessionToken(
    SESSION_COOKIES.map((n) => jar.get(n)?.value).find(Boolean),
  );
}

/** Pages that need a user: redirect to sign-in. Pages render in parallel with layouts, so each page guards itself. */
export async function requireUser(callbackUrl: string) {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect(`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return actor;
}
