const IRN_APP_ID = 'no.irn.prayertimes';
const IOS_VERSION = '2.0.1';
const LEGACY_IOS_NAME = 'Bønnetid (gammel)';
const IRN_LAUNCHER = `${IRN_APP_ID}.SplashActivity`;
const USE_EXACT_ALARM = 'android.permission.USE_EXACT_ALARM';
const SCHEDULE_EXACT_ALARM = 'android.permission.SCHEDULE_EXACT_ALARM';

const scheduleExactAlarm = (config) => ({
  ...config,
  android: {
    ...config.android,
    permissions: config.android.permissions.map((permission) =>
      permission === USE_EXACT_ALARM ? SCHEDULE_EXACT_ALARM : permission,
    ),
  },
});

const irnVariant = (config) => {
  const { ios } = config;
  const legacyGroups = ios.entitlements['com.apple.security.application-groups'];

  return {
    ...config,
    scheme: [config.scheme, IRN_APP_ID],
    ios: {
      ...ios,
      version: IOS_VERSION,
      runtimeVersion: config.version,
      bundleIdentifier: IRN_APP_ID,
      entitlements: {
        ...ios.entitlements,
        'com.apple.security.application-groups': [`group.${IRN_APP_ID}`, ...legacyGroups],
      },
    },
    android: {
      ...config.android,
      package: IRN_APP_ID,
      googleServicesFile: './google-services.json',
    },
    plugins: [
      ...config.plugins.map((plugin) =>
        plugin === './plugins/withCarFormFactors' ? [plugin, { launcherAlias: IRN_LAUNCHER }] : plugin,
      ),
      ['./plugins/withLauncherAlias', { name: IRN_LAUNCHER }],
    ],
  };
};

const legacyIos = (config) => ({
  ...config,
  ios: {
    ...config.ios,
    version: IOS_VERSION,
    runtimeVersion: config.version,
    icon: {
      light: './assets/images/icon-legacy.png',
      dark: './assets/images/icon-legacy-dark.png',
      tinted: './assets/images/icon-legacy-tinted.png',
    },
    infoPlist: { ...config.ios.infoPlist, CFBundleDisplayName: LEGACY_IOS_NAME },
  },
});

module.exports = ({ config }) => {
  const alarmConfig = process.env.EXACT_ALARM === 'schedule' ? scheduleExactAlarm(config) : config;
  return process.env.APP_VARIANT === 'irn' ? irnVariant(alarmConfig) : legacyIos(alarmConfig);
};
