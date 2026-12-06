/**
 * Pipeline's one email layout. Every email is a short letter: a heading that says what happened, a few lines of
 * why it matters, one action, and a footer saying why it arrived. Built with tables and inline styles because
 * that is what Outlook, Gmail and Apple Mail all render the same way; dark like the product.
 * Every string passed in is escaped here, so names, titles and reviewer notes can never inject markup.
 */
export type PipMood = 'idle' | 'happy' | 'concerned';

export type EmailContent = {
  /** Inbox preview line, shown after the subject. */
  preheader: string;
  heading: string;
  paragraphs?: string[];
  /** Someone else's words (a reviewer's reason, a moderator's note), set apart and attributed. */
  quote?: { label: string; text: string };
  /** Short facts, label then value. */
  facts?: [string, string][];
  /** A list of linked items (digests). */
  items?: { title: string; url: string }[];
  action?: { label: string; url: string };
  /** Show the action's address as text too: for sign-in and invitation links that must work when copied. */
  showLink?: boolean;
  /** Small print under the action: expiry, "ignore if this wasn't you". */
  note?: string;
  mood?: PipMood;
  footer: { reason: string; manageUrl?: string; unsubscribeUrl?: string };
};

const C = {
  page: '#000000',
  card: '#141414',
  sunken: '#0b0b0b',
  border: '#262626',
  text: '#f5f5f5',
  body: '#d4d4d4',
  muted: '#a3a3a3',
  lime: '#bde25b',
  ink: '#0a0a0a',
  violet: '#ad89fd',
};
const FONT = `'Space Grotesk',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Only http(s) links reach an href. */
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? escapeHtml(u) : '#');

export function renderEmail(c: EmailContent, appUrl: string): { html: string; text: string } {
  const e = escapeHtml;
  const p = (s: string, style = '') =>
    `<p style="margin:0 0 16px;font:400 15px/1.6 ${FONT};color:${C.body};${style}">${e(s)}</p>`;

  const pip = c.mood
    ? `<img src="${safeUrl(`${appUrl}/email/pip-${c.mood}.png`)}" width="56" height="56" alt="" style="display:block;border:0;width:56px;height:56px;margin:0 0 20px">`
    : '';
  const quote = c.quote
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px"><tr><td style="background:${C.sunken};border:1px solid ${C.border};border-radius:12px;padding:16px 18px">
<p style="margin:0 0 6px;font:500 12px/1.4 ${FONT};color:${C.violet}">${e(c.quote.label)}</p>
<p style="margin:0;font:400 15px/1.6 ${FONT};color:${C.text};white-space:pre-wrap">${e(c.quote.text)}</p></td></tr></table>`
    : '';
  const facts = c.facts?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid ${C.border}">${c.facts
        .map(
          ([k, v]) =>
            `<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid ${C.border};font:400 13px/1.5 ${FONT};color:${C.muted};width:38%;vertical-align:top">${e(k)}</td><td style="padding:10px 0;border-bottom:1px solid ${C.border};font:500 14px/1.5 ${FONT};color:${C.text}">${e(v)}</td></tr>`,
        )
        .join('')}</table>`
    : '';
  const items = c.items?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-top:1px solid ${C.border}">${c.items
        .map(
          (i) =>
            `<tr><td style="padding:14px 0;border-bottom:1px solid ${C.border}"><a href="${safeUrl(i.url)}" style="font:500 15px/1.5 ${FONT};color:${C.text};text-decoration:none">${e(i.title)}&nbsp;<span style="color:${C.lime}">&rarr;</span></a></td></tr>`,
        )
        .join('')}</table>`
    : '';
  // A "bulletproof" button: the table cell carries the colour, so it survives clients that drop padding on links.
  const action = c.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 ${c.showLink ? 16 : c.note ? 24 : 0}px"><tr><td bgcolor="${C.lime}" style="border-radius:999px;background:${C.lime}">
<a href="${safeUrl(c.action.url)}" style="display:inline-block;padding:13px 26px;font:600 15px/1 ${FONT};color:${C.ink};text-decoration:none;border-radius:999px">${e(c.action.label)}</a></td></tr></table>`
    : '';
  const link =
    c.action && c.showLink
      ? `<p style="margin:0 0 24px;font:400 13px/1.5 ${FONT};color:${C.muted}">Or paste this link into your browser:<br><a href="${safeUrl(c.action.url)}" style="font:400 12px/1.6 ${MONO};color:${C.muted};word-break:break-all">${e(c.action.url)}</a></p>`
      : '';
  const note = c.note
    ? `<p style="margin:0;padding-top:20px;border-top:1px solid ${C.border};font:400 13px/1.6 ${FONT};color:${C.muted}">${e(c.note)}</p>`
    : '';
  const footerLinks = [
    c.footer.manageUrl &&
      `<a href="${safeUrl(c.footer.manageUrl)}" style="color:${C.muted}">Notification settings</a>`,
    c.footer.unsubscribeUrl &&
      `<a href="${safeUrl(c.footer.unsubscribeUrl)}" style="color:${C.muted}">Unsubscribe from these</a>`,
  ]
    .filter(Boolean)
    .join(' &nbsp;·&nbsp; ');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${e(c.heading)}</title>
<style>a{color:${C.lime}}@media (max-width:600px){.card{padding:28px 22px!important}.wrap{padding:24px 12px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page}">${e(c.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page}"><tr><td class="wrap" align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 20px"><a href="${safeUrl(appUrl)}" style="font:700 17px/1 ${FONT};letter-spacing:0.14em;color:${C.lime};text-decoration:none">PIPELINE</a></td></tr>
<tr><td class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:16px;padding:36px 36px 32px">
${pip}<h1 style="margin:0 0 16px;font:500 24px/1.3 ${FONT};letter-spacing:-0.01em;color:${C.text}">${e(c.heading)}</h1>
${(c.paragraphs ?? []).map((s) => p(s)).join('\n')}
${quote}${facts}${items}${action}${link}${note}
</td></tr>
<tr><td style="padding:24px 4px 0;font:400 12px/1.6 ${FONT};color:${C.muted}">
<p style="margin:0 0 8px">${e(c.footer.reason)}</p>
${footerLinks ? `<p style="margin:0 0 8px">${footerLinks}</p>` : ''}
<p style="margin:0">Pipeline helps open-source projects work toward the Digital Public Goods Standard. Readiness scores are our own estimate, not DPG certification.</p>
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    c.heading,
    ...(c.paragraphs ?? []),
    c.quote && `${c.quote.label}:\n${c.quote.text}`,
    c.facts?.map(([k, v]) => `${k}: ${v}`).join('\n'),
    c.items?.map((i) => `- ${i.title}\n  ${i.url}`).join('\n\n'),
    c.action && `${c.action.label}: ${c.action.url}`,
    c.note,
    '—',
    c.footer.reason,
    c.footer.manageUrl && `Notification settings: ${c.footer.manageUrl}`,
    c.footer.unsubscribeUrl && `Unsubscribe from these: ${c.footer.unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { html, text };
}
