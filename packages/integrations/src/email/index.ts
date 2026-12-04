import type { EmailProvider } from '@pipeline/domain';
import type { IntegrationsConfig } from '../config';
import { createCloudflareEmailProvider } from './cloudflare';
import { createSmtpEmailProvider } from './smtp';

export const createEmailProvider = (cfg: IntegrationsConfig['email']): EmailProvider =>
  cfg.provider === 'cloudflare' ? createCloudflareEmailProvider(cfg) : createSmtpEmailProvider(cfg);
