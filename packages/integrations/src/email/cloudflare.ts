import type { EmailMessage, EmailProvider } from '@pipeline/domain';

export class CloudflareEmailError extends Error {
  constructor(
    readonly status: number,
    readonly codes: Array<{ code: number; message: string }>,
  ) {
    super(
      `Cloudflare email send failed (${status}): ${codes.map((c) => c.message).join(', ') || 'unknown error'}`,
    );
  }
  /** 409 sending_not_ready, 429 throttled and 5xx are worth retrying; the rest are permanent. */
  get retryable() {
    return this.status === 409 || this.status === 429 || this.status >= 500;
  }
}

/**
 * Cloudflare Email Service over REST, callable from any server (no Worker needed):
 * POST /accounts/{account_id}/email/sending/send with an API token that has "Email Sending Write".
 */
export function createCloudflareEmailProvider(cfg: {
  accountId: string;
  apiToken: string;
  from: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}): EmailProvider {
  const url = `${cfg.baseUrl ?? 'https://api.cloudflare.com/client/v4'}/accounts/${cfg.accountId}/email/sending/send`;
  const doFetch = cfg.fetch ?? fetch;
  return {
    name: 'cloudflare',
    async send(msg: EmailMessage) {
      const res = await doFetch(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${cfg.apiToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: cfg.from,
          to: msg.to,
          subject: msg.subject,
          text: msg.text,
          ...(msg.html ? { html: msg.html } : {}),
          ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
          ...(msg.headers ? { headers: msg.headers } : {}),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        success: boolean;
        errors?: Array<{ code: number; message: string }>;
        result?: { message_id?: string };
      } | null;
      if (!res.ok || !body?.success || !body.result?.message_id)
        throw new CloudflareEmailError(res.status, body?.errors ?? []);
      return { messageId: body.result.message_id };
    },
  };
}
