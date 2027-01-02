const { withMainActivity } = require('expo/config-plugins');

const ANCHOR = 'super.onNewIntent(intent)';
const FORWARD = `if (reactHost?.currentReactContext == null && intent.hasExtra("google.message_id")) {
      intent.extras?.let(expo.modules.notifications.notifications.NotificationManager::onNotificationResponseFromExtras)
    }`;

module.exports = function withColdStartNotificationTap(config) {
  return withMainActivity(config, (activityConfig) => {
    const { contents } = activityConfig.modResults;
    if (contents.includes(FORWARD)) return activityConfig;
    if (!contents.includes(ANCHOR)) {
      throw new Error('withColdStartNotificationTap: MainActivity has no onNewIntent to extend');
    }
    activityConfig.modResults.contents = contents.replace(ANCHOR, `${FORWARD}\n    ${ANCHOR}`);
    return activityConfig;
  });
};
