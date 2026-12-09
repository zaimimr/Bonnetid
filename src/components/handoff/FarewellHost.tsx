import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useFeatureFlagResult } from 'posthog-react-native';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, Divider, ListRow, Sheet } from '@/components/ui';
import { IRN_APP_STORE_URL, isIrnApp } from '@/lib/appIdentity';
import { openIrnApp, sendHandoff } from '@/lib/handoffTransfer';
import { t } from '@/lib/i18n';
import { posthog, track } from '@/lib/telemetry';
import { useSession } from '@/store/session';
import { useOnboardingDone, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

function StepNumber({ value }: { value: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 28,
        height: 28,
        borderRadius: radius.full,
        backgroundColor: theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <AppText size="sm" weight="bold" color={theme.colors.primary}>
        {value}
      </AppText>
    </View>
  );
}

function openStore() {
  track('handoff_store_opened');
  Linking.openURL(IRN_APP_STORE_URL).catch(() => {});
}

export function FarewellHost() {
  const theme = useTheme();
  const flagOn = useFeatureFlagResult('irn-handoff', posthog)?.enabled === true;
  const onboardingDone = useOnboardingDone();
  const handoffSent = useSettings((state) => state.handoffSent);
  const openedFromNotification = useSession((state) => state.openedFromNotification);
  const interruption = useSession((state) => state.interruption);
  const [dismissed, setDismissed] = useState(false);
  const [notInstalled, setNotInstalled] = useState(false);
  const active = flagOn && !isIrnApp;

  useEffect(() => {
    if (!active || !onboardingDone || openedFromNotification) return;
    if (!useSession.getState().claimInterruption('handoff')) return;
    track('handoff_shown', { sent: useSettings.getState().handoffSent });
  }, [active, onboardingDone, openedFromNotification]);

  const close = () => setDismissed(true);

  const transfer = async () => {
    setNotInstalled(false);
    const sent = await sendHandoff();
    track(sent ? 'handoff_sent' : 'handoff_not_installed');
    if (!sent) {
      setNotInstalled(true);
      return;
    }
    const settings = useSettings.getState();
    settings.setNotificationsEnabled(false);
    settings.setLiveActivityEnabled(false);
    settings.markHandoffSent();
  };

  const visible = interruption === 'handoff' && !dismissed;

  if (handoffSent) {
    return (
      <Sheet visible={visible} onClose={close} title={t('irn.movedDoneTitle')}>
        <AppText size="md" tone="textSecondary">
          {t('irn.movedDoneBody')}
        </AppText>
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          <Button
            label={t('irn.movedOpen')}
            fullWidth
            onPress={() => openIrnApp().catch(openStore)}
          />
          <Button label={t('irn.movedClose')} variant="ghost" fullWidth onPress={close} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={close} title={t('irn.movedTitle')}>
      <View style={{ gap: spacing.lg }}>
        <AppText size="md" tone="textSecondary">
          {t('irn.movedBody')}
        </AppText>
        <Card padding="xs" rounded="xl">
          <ListRow
            title={t('irn.movedDownload')}
            leading={<StepNumber value={1} />}
            chevron
            onPress={openStore}
          />
          <Divider />
          <ListRow
            title={t('irn.movedTransfer')}
            subtitle={t('irn.movedTransferBody')}
            leading={<StepNumber value={2} />}
            chevron
            onPress={transfer}
          />
        </Card>
        {notInstalled && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
            <Icon name="warning-circle" size={18} color={theme.colors.danger} />
            <AppText size="sm" color={theme.colors.danger} style={{ flex: 1 }}>
              {t('irn.movedNotInstalled')}
            </AppText>
          </View>
        )}
      </View>
      <View style={{ marginTop: spacing.xl }}>
        <Button label={t('irn.movedLater')} variant="ghost" fullWidth onPress={close} />
      </View>
    </Sheet>
  );
}
