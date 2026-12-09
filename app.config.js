const IRN_APP_ID = 'no.irn.prayertimes';

module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'irn') return config;

  const { appleTeamId, ...ios } = config.ios;

  return {
    ...config,
    scheme: [config.scheme, IRN_APP_ID],
    ios: {
      ...ios,
      bundleIdentifier: IRN_APP_ID,
      entitlements: {
        ...ios.entitlements,
        'com.apple.security.application-groups': [`group.${IRN_APP_ID}`],
      },
    },
    android: { ...config.android, package: IRN_APP_ID },
    plugins: config.plugins.filter((plugin) => plugin !== './plugins/withCarPlay'),
  };
};
