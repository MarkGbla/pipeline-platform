import type { DbClient } from '../client';
import type { EmailDeliveryStatus, EmailFrequency } from '../generated/prisma/client';

export type NewNotification = {
  recipientUserId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  dedupeKey: string;
};

export function createNotificationRepository(db: DbClient) {
  return {
    /** Insert unless the dedupe key exists. Returns null for a duplicate. */
    async create(n: NewNotification) {
      const rows = await db.notification.createManyAndReturn({
        data: [n],
        skipDuplicates: true,
        select: { id: true },
      });
      return rows[0] ?? null;
    },
    find: (id: string) => db.notification.findUnique({ where: { id } }),
    list: (userId: string, before?: Date) =>
      db.notification.findMany({
        where: { recipientUserId: userId, createdAt: before ? { lt: before } : undefined },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    unreadCount: (userId: string) =>
      db.notification.count({ where: { recipientUserId: userId, readAt: null } }),
    markRead: (userId: string, ids: string[] | 'all', at: Date) =>
      db.notification.updateMany({
        where: { recipientUserId: userId, readAt: null, ...(ids === 'all' ? {} : { id: { in: ids } }) },
        data: { readAt: at },
      }),
    markEmailed: (ids: string[], at: Date) =>
      db.notification.updateMany({ where: { id: { in: ids } }, data: { emailedAt: at } }),
    /** Unemailed, unread notifications since `since` for digests. */
    pendingSince: (since: Date) =>
      db.notification.findMany({
        where: { emailedAt: null, readAt: null, createdAt: { gte: since } },
        orderBy: { createdAt: 'asc' },
        take: 5000,
      }),

    preferences: (userId: string) => db.notificationPreference.findMany({ where: { userId } }),
    preferencesFor: (userIds: string[], type: string) =>
      db.notificationPreference.findMany({ where: { userId: { in: userIds }, type } }),
    setPreference: (userId: string, type: string, p: { inApp?: boolean; email?: EmailFrequency }) =>
      db.notificationPreference.upsert({
        where: { userId_type: { userId, type } },
        create: { userId, type, ...p },
        update: p,
      }),

    recipientEmail: async (userId: string) =>
      (await db.user.findUnique({ where: { id: userId }, select: { email: true, status: true } })) ?? null,
    isSuppressed: async (email: string) =>
      !!(await db.emailSuppression.findUnique({ where: { email: email.toLowerCase() } })),
    suppress: (email: string, reason: string) =>
      db.emailSuppression.upsert({
        where: { email: email.toLowerCase() },
        create: { email: email.toLowerCase(), reason },
        update: { reason },
      }),
    unsuppress: (email: string) => db.emailSuppression.deleteMany({ where: { email: email.toLowerCase() } }),
    suppression: (email: string) => db.emailSuppression.findUnique({ where: { email: email.toLowerCase() } }),

    findDelivery: (key: string) => db.emailDelivery.findUnique({ where: { key } }),
    recordDelivery: (
      key: string,
      d: {
        toAddress: string;
        subject: string;
        status: EmailDeliveryStatus;
        providerMessageId?: string;
        lastError?: string;
      },
    ) =>
      db.emailDelivery.upsert({
        where: { key },
        create: { key, ...d, attempts: 1 },
        update: { ...d, attempts: { increment: 1 } },
      }),
    markDeliveryByMessageId: (providerMessageId: string, status: EmailDeliveryStatus) =>
      db.emailDelivery.updateMany({ where: { providerMessageId }, data: { status } }),
  };
}
