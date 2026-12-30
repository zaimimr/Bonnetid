export type AdhanOfferState = {
  firstSession: boolean;
  notificationsEnabled: boolean;
  sound: string;
  offerSeen: boolean;
  pickerUsed: boolean;
};

export function isFirstSession(lastSessionVersion: string | null, appVersion: string): boolean {
  return lastSessionVersion !== appVersion;
}

export function adhanOfferEligible(state: AdhanOfferState): boolean {
  if (state.firstSession || state.offerSeen || state.pickerUsed) return false;
  return state.notificationsEnabled && state.sound === 'default';
}
