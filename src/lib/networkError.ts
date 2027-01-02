const OFFLINE_ERROR = 'OfflineError';

export function offlineError(cause: unknown): Error {
  const error = new Error(cause instanceof Error ? cause.message : String(cause), { cause });
  error.name = OFFLINE_ERROR;
  return error;
}

export function isOfflineError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return (
    name === OFFLINE_ERROR ||
    (typeof message === 'string' && message.startsWith(`${OFFLINE_ERROR}: `))
  );
}
