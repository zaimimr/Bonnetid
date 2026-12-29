import { Platform } from 'react-native';
import * as Application from 'expo-application';
import { readLegacyIrnSettings } from '../../modules/prayer-widget';

export const IRN_APP_ID = 'no.irn.prayertimes';
const IOS_FRESH_INSTALL_WINDOW_MS = 60 * 60 * 1000;

export const isIrnApp = Application.applicationId === IRN_APP_ID;

export const STORE_IDS = isIrnApp
  ? { ios: '1615293231', android: IRN_APP_ID }
  : { ios: '6792056685', android: 'no.irn.bonnetid' };

export const PRIVACY_POLICY_URL = isIrnApp || Platform.OS === 'ios'
  ? 'https://zaimimr.github.io/bonnetid-personvern/irn/'
  : 'https://zaimimr.github.io/bonnetid-personvern/';

export const IRN_APP_STORE_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/app/id1615293231'
    : `https://play.google.com/store/apps/details?id=${IRN_APP_ID}`;

export const SHARE_STORE_URL =
  Platform.OS === 'ios'
    ? IRN_APP_STORE_URL
    : `https://play.google.com/store/apps/details?id=${STORE_IDS.android}`;

export const MOSQUE_ADMIN_URL = 'https://main-admin.bonnetider.eu';

export const HIJRI_CALENDAR_URL = 'https://hijrikalender.no/';

export const IRN_APP_LOOKUP_URL = 'https://itunes.apple.com/lookup?id=1615293231&country=no';

export async function isOldAppUpgrade(): Promise<boolean> {
  if (!isIrnApp) return false;
  if (readLegacyIrnSettings()) return true;
  const installed = await Application.getInstallationTimeAsync();
  if (Platform.OS === 'android') {
    const updated = await Application.getLastUpdateTimeAsync();
    return updated.getTime() > installed.getTime();
  }
  return Date.now() - installed.getTime() > IOS_FRESH_INSTALL_WINDOW_MS;
}
