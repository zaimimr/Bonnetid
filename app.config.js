const IRN_APP_ID = 'no.irn.prayertimes';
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
      bundleIdentifier: IRN_APP_ID,
      entitlements: {
        ...ios.entitlements,
        'com.apple.security.application-groups': [`group.${IRN_APP_ID}`, ...legacyGroups],
      },
    },
    android: { ...config.android, package: IRN_APP_ID },
    plugins: [
      ...config.plugins.map((plugin) =>
        plugin === './plugins/withCarFormFactors' ? [plugin, { launcherAlias: IRN_LAUNCHER }] : plugin,
      ),
      ['./plugins/withLauncherAlias', { name: IRN_LAUNCHER }],
    ],
  };
};

module.exports = ({ config }) => {
  const alarmConfig = process.env.EXACT_ALARM === 'schedule' ? scheduleExactAlarm(config) : config;
  return process.env.APP_VARIANT === 'irn' ? irnVariant(alarmConfig) : alarmConfig;
};
