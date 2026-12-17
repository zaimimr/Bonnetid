const IRN_APP_ID = 'no.irn.prayertimes';

module.exports = ({ config }) => {
  const [major, minor, patch] = config.version.split('.').map(Number);

  return {
    ...config,
    android: {
      ...config.android,
      ...(process.env.APP_VARIANT === 'irn' && { package: IRN_APP_ID }),
      versionCode: 2_000_000 + major * 10_000 + minor * 100 + patch,
    },
  };
};
