const SUPPORT_LINK = 'bonnetid://feedback';

export type RemoteNotification = {
  date?: number;
  request: { identifier: string; trigger?: unknown; content?: { data?: unknown } };
};

type LinkCarrier = { link?: unknown } | null | undefined;

export function isSupportReply({ request }: RemoteNotification): boolean {
  const trigger = request.trigger as { payload?: LinkCarrier } | null | undefined;
  const data = request.content?.data as LinkCarrier;
  return trigger?.payload?.link === SUPPORT_LINK || data?.link === SUPPORT_LINK;
}

export function notificationKey(notification: RemoteNotification): string {
  return `${notification.request.identifier}|${notification.date ?? ''}`;
}
