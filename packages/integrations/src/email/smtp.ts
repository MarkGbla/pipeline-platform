import type { EmailMessage, EmailProvider } from '@pipeline/domain';
import nodemailer from 'nodemailer';

export function createSmtpEmailProvider(cfg: { url: string; from: string }): EmailProvider {
  const transport = nodemailer.createTransport(cfg.url);
  return {
    name: 'smtp',
    async send(msg: EmailMessage) {
      const info = await transport.sendMail({
        from: cfg.from,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        replyTo: msg.replyTo,
        headers: msg.headers,
      });
      return { messageId: info.messageId };
    },
  };
}
