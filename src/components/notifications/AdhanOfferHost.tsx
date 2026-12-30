import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, InlineLink, Sheet } from '@/components/ui';
import { useFeature } from '@/hooks/useFeature';
import { adhanOfferEligible, isFirstSession } from '@/lib/adhanOffer';
import { t } from '@/lib/i18n';
import { appVersion, track } from '@/lib/telemetry';
import { useSession } from '@/store/session';
import { useOnboardingDone, useSettings, useSettingsHydrated } from '@/store/settings';
import { spacing } from '@/theme/tokens';

const OFFER_DELAY_MS = 3000;

type OfferChoice = 'adhan' | 'keep' | 'choose' | 'dismissed';

export function AdhanOfferHost() {
  const router = useRouter();
  const enabled = useFeature('adhan-sound-offer');
  const hydrated = useSettingsHydrated();
  const onboardingDone = useOnboardingDone();
  const openedFromNotification = useSession((state) => state.openedFromNotification);
  const interruption = useSession((state) => state.interruption);
  const firstSession = useRef<boolean | null>(null);
  const [answered, setAnswered] = useState(false);

  useEffect(() => {
    if (!hydrated || !onboardingDone) return;
    if (firstSession.current == null) {
      const version = appVersion();
      const settings = useSettings.getState();
      firstSession.current = isFirstSession(settings.lastSessionVersion, version);
      settings.setLastSessionVersion(version);
    }
    if (!enabled || openedFromNotification) return;
    const timer = setTimeout(() => {
      const settings = useSettings.getState();
      const eligible = adhanOfferEligible({
        firstSession: firstSession.current !== false,
        notificationsEnabled: settings.notificationsEnabled,
        sound: settings.notificationSound,
        offerSeen: settings.adhanOfferSeen,
        pickerUsed:
          settings.soundPickerUsed || Object.keys(settings.notificationPrayerSounds).length > 0,
      });
      if (!eligible || !useSession.getState().claimInterruption('adhan_offer')) return;
      settings.markAdhanOfferSeen();
      track('adhan_offer_shown');
    }, OFFER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [hydrated, onboardingDone, enabled, openedFromNotification]);

  const answer = (choice: OfferChoice) => {
    setAnswered(true);
    track('adhan_offer_answered', { choice });
  };

  const applyAdhan = () => {
    useSettings.getState().setNotificationSound('adhan');
    track('notification_sound_changed', { sound: 'adhan', source: 'offer' });
    answer('adhan');
  };

  const chooseSound = () => {
    answer('choose');
    router.push('/notification-sound');
  };

  return (
    <Sheet
      visible={interruption === 'adhan_offer' && !answered}
      onClose={() => answer('dismissed')}
      title={t('notifications.adhanOffer.title')}>
      <View style={{ gap: spacing.sm }}>
        <Button label={t('notifications.adhanOffer.use')} fullWidth onPress={applyAdhan} />
        <Button
          label={t('notifications.adhanOffer.keep')}
          variant="secondary"
          fullWidth
          onPress={() => answer('keep')}
        />
        <InlineLink
          label={t('notifications.adhanOffer.choose')}
          icon="speaker-high"
          onPress={chooseSound}
        />
      </View>
    </Sheet>
  );
}
