const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const hasName = (items, name) => (items ?? []).some((item) => item.$['android:name'] === name);

const isLauncherFilter = (filter) =>
  hasName(filter.action, 'android.intent.action.MAIN') &&
  hasName(filter.category, 'android.intent.category.LAUNCHER');

const isShortcuts = (metaData) => metaData.$['android:name'] === 'android.app.shortcuts';

module.exports = function withLauncherAlias(config, { name }) {
  return withAndroidManifest(config, (manifestConfig) => {
    const manifest = manifestConfig.modResults;
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(manifest);

    const filters = mainActivity['intent-filter'] ?? [];
    const metaData = mainActivity['meta-data'] ?? [];
    mainActivity['intent-filter'] = filters.filter((filter) => !isLauncherFilter(filter));
    mainActivity['meta-data'] = metaData.filter((item) => !isShortcuts(item));

    const aliases = application['activity-alias'] ?? [];
    const alias = aliases.find((item) => item.$['android:name'] === name) ?? {
      $: {
        'android:name': name,
        'android:targetActivity': '.MainActivity',
        'android:exported': 'true',
      },
    };
    alias['intent-filter'] = [...(alias['intent-filter'] ?? []), ...filters.filter(isLauncherFilter)];
    alias['meta-data'] = [...(alias['meta-data'] ?? []), ...metaData.filter(isShortcuts)];
    application['activity-alias'] = [...aliases.filter((item) => item !== alias), alias];

    return manifestConfig;
  });
};
