export type EmailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  headers?: Record<string, string>;
};

/** Implementations: Cloudflare Email Service (hosted), SMTP (self-hosting, Mailpit locally). */
export interface EmailProvider {
  readonly name: string;
  send(msg: EmailMessage): Promise<{ messageId: string }>;
}
