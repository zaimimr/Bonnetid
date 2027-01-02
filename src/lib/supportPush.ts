const SUPPORT_LINK = 'bonnetid://feedback';

export type RemoteNotification = {
  date?: number;
  request: { identifier: string; trigger?: unknown };
};

export function isSupportReply(notification: RemoteNotification): boolean {
  const trigger = notification.request.trigger as
    | { payload?: { link?: unknown } | null }
    | null
    | undefined;
  return trigger?.payload?.link === SUPPORT_LINK;
}

export function notificationKey(notification: RemoteNotification): string {
  return `${notification.request.identifier}|${notification.date ?? ''}`;
}
