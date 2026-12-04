import { createServer, type Server } from 'node:http';
import type { EmailProvider } from '@pipeline/domain';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CloudflareEmailError, createCloudflareEmailProvider } from '../src/email/cloudflare';
import { createSmtpEmailProvider } from '../src/email/smtp';

type Received = { to: string[]; subject: string; text: string; replyTo?: string };

/** Every EmailProvider must pass this suite. */
function emailContract(
  name: string,
  setup: () => { provider: EmailProvider; lastReceived: () => Promise<Received> },
) {
  describe(`EmailProvider contract: ${name}`, () => {
    it('sends a message and returns a message id', async () => {
      const { provider, lastReceived } = setup();
      const { messageId } = await provider.send({
        to: 'owner@example.org',
        subject: 'Assessment complete',
        text: 'Your readiness score changed. Open Pipeline to see it.',
        replyTo: 'support@example.org',
      });
      expect(messageId).toBeTruthy();
      const got = await lastReceived();
      expect(got.to).toEqual(['owner@example.org']);
      expect(got.subject).toBe('Assessment complete');
      expect(got.text).toContain('readiness score');
      expect(got.replyTo).toBe('support@example.org');
    });
  });
}

// ---- SMTP against a real Mailpit ----
let mailpit: StartedTestContainer;
let mailpitApi = '';
beforeAll(async () => {
  mailpit = await new GenericContainer('axllent/mailpit:latest')
    .withExposedPorts(1025, 8025)
    .withWaitStrategy(Wait.forHttp('/livez', 8025))
    .start();
  mailpitApi = `http://${mailpit.getHost()}:${mailpit.getMappedPort(8025)}/api/v1`;
}, 120_000);
afterAll(() => mailpit?.stop());

emailContract('smtp (Mailpit)', () => ({
  provider: createSmtpEmailProvider({
    url: `smtp://${mailpit.getHost()}:${mailpit.getMappedPort(1025)}`,
    from: 'Pipeline <no-reply@pipeline.test>',
  }),
  lastReceived: async () => {
    const list = (await (await fetch(`${mailpitApi}/messages`)).json()) as {
      messages: Array<{ ID: string }>;
    };
    const msg = (await (await fetch(`${mailpitApi}/message/${list.messages[0]!.ID}`)).json()) as {
      To: Array<{ Address: string }>;
      Subject: string;
      Text: string;
      ReplyTo: Array<{ Address: string }>;
    };
    return {
      to: msg.To.map((t) => t.Address),
      subject: msg.Subject,
      text: msg.Text,
      replyTo: msg.ReplyTo[0]?.Address,
    };
  },
}));

// ---- Cloudflare against a fake of the documented REST API ----
let server: Server;
let cfBase = '';
const cfRequests: Array<{ url: string; auth?: string; body: Record<string, unknown> }> = [];
let cfFail: { status: number; code: number; message: string } | null = null;
beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      cfRequests.push({ url: req.url!, auth: req.headers.authorization, body: JSON.parse(raw) });
      res.setHeader('content-type', 'application/json');
      if (cfFail) {
        res.statusCode = cfFail.status;
        return res.end(
          JSON.stringify({
            success: false,
            errors: [{ code: cfFail.code, message: cfFail.message }],
            messages: [],
            result: null,
          }),
        );
      }
      res.end(
        JSON.stringify({
          success: true,
          errors: [],
          messages: [],
          result: { message_id: 'cf-msg-1', delivered: [], queued: [], permanent_bounces: [] },
        }),
      );
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  cfBase = `http://127.0.0.1:${(server.address() as { port: number }).port}/client/v4`;
});
afterAll(() => new Promise((r) => server.close(r)));

const cf = () =>
  createCloudflareEmailProvider({
    accountId: 'acc123',
    apiToken: 'tok',
    from: 'no-reply@pipeline.test',
    baseUrl: cfBase,
  });
emailContract('cloudflare (REST fake)', () => ({
  provider: cf(),
  lastReceived: async () => {
    const b = cfRequests.at(-1)!.body as {
      to: string | string[];
      subject: string;
      text: string;
      reply_to?: string;
    };
    return { to: [b.to].flat(), subject: b.subject, text: b.text, replyTo: b.reply_to };
  },
}));

describe('cloudflare specifics', () => {
  it('calls the documented endpoint with a bearer token', async () => {
    cfFail = null;
    await cf().send({ to: 'a@example.org', subject: 's', text: 't' });
    expect(cfRequests.at(-1)!.url).toBe('/client/v4/accounts/acc123/email/sending/send');
    expect(cfRequests.at(-1)!.auth).toBe('Bearer tok');
  });
  it('surfaces API errors and marks throttling as retryable', async () => {
    cfFail = { status: 429, code: 10004, message: 'email.sending.error.throttled' };
    const err = await cf()
      .send({ to: 'a@example.org', subject: 's', text: 't' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(CloudflareEmailError);
    expect(err.retryable).toBe(true);
    cfFail = { status: 403, code: 10204, message: 'email.sending.error.sender_not_configured' };
    const perm = await cf()
      .send({ to: 'a@example.org', subject: 's', text: 't' })
      .catch((e) => e);
    expect(perm.retryable).toBe(false);
    cfFail = null;
  });
});
