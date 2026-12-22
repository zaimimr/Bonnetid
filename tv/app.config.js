const IRN_APP_ID = 'no.irn.prayertimes';
const IRN_TVOS_VERSION = '3.0.0';

module.exports = ({ config }) => {
  const [major, minor, patch] = config.version.split('.').map(Number);

  const irn = process.env.APP_VARIANT === 'irn';

  return {
    ...config,
    ios: {
      ...config.ios,
      ...(irn && { bundleIdentifier: IRN_APP_ID, version: IRN_TVOS_VERSION }),
    },
    android: {
      ...config.android,
      ...(irn && { package: IRN_APP_ID }),
      versionCode: 2_000_000 + major * 10_000 + minor * 100 + patch,
    },
  };
};
