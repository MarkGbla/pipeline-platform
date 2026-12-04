import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Starts TOTP enrolment; returns the secret and an otpauth:// URI for the authenticator app. */
export const POST = apiHandler({}, async ({ actor, services }) => {
  const me = await services.identity.getMe(actor);
  return { body: await services.identity.beginTotpEnrollment(actor, me.email ?? me.id) };
});
