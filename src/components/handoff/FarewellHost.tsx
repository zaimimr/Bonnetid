import { useEffect, useState } from 'react';
import { BackHandler, Linking, Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeatureFlagResult } from 'posthog-react-native';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, Divider, ListRow, Sheet } from '@/components/ui';
import { useNewAppLive } from '@/hooks/useNewAppLive';
import { useResponsive } from '@/hooks/useResponsive';
import { IRN_APP_STORE_URL, isIrnApp } from '@/lib/appIdentity';
import { MOVED_LOG_KEY, handoffStage } from '@/lib/handoff';
import { openIrnApp, sendHandoff } from '@/lib/handoffTransfer';
import { t } from '@/lib/i18n';
import { posthog, track } from '@/lib/telemetry';
import { usePrayerLog } from '@/store/prayerLog';
import { useSession } from '@/store/session';
import { useOnboardingDone, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { prayerWidgetAvailable } from '../../../modules/prayer-widget';

const importsAutomatically = prayerWidgetAvailable;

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

function openNewApp() {
  openIrnApp().catch(openStore);
}

function FarewellSteps({ notInstalled, onTransfer }: { notInstalled: boolean; onTransfer: () => void }) {
  const theme = useTheme();
  if (importsAutomatically) {
    return (
      <View style={{ gap: spacing.lg }}>
        <AppText size="md" tone="textSecondary">
          {t('irn.movedBody')} {t('irn.movedAuto')}
        </AppText>
        <Button label={t('irn.movedDownload')} size="lg" fullWidth onPress={openStore} />
      </View>
    );
  }
  return (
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
          onPress={onTransfer}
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
  );
}

function FarewellLock({
  sent,
  notInstalled,
  onTransfer,
}: {
  sent: boolean;
  notInstalled: boolean;
  onTransfer: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentMaxWidth } = useResponsive();

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          paddingTop: insets.top + spacing.xxl,
          paddingBottom: insets.bottom + spacing.lg,
          paddingStart: insets.left + spacing.lg,
          paddingEnd: insets.right + spacing.lg,
        }}>
        <View style={{ flex: 1, width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center', gap: spacing.lg }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ gap: spacing.lg }}
            showsVerticalScrollIndicator={false}>
            <AppText size="xxl" weight="bold" heading>
              {sent ? t('irn.movedDoneTitle') : t('irn.movedTitle')}
            </AppText>
            {sent ? (
              <AppText size="md" tone="textSecondary">
                {t('irn.movedDoneBody')}
              </AppText>
            ) : (
              <FarewellSteps notInstalled={notInstalled} onTransfer={onTransfer} />
            )}
          </ScrollView>
          {sent && <Button label={t('irn.movedOpen')} size="lg" fullWidth onPress={openNewApp} />}
        </View>
      </View>
    </Modal>
  );
}

export function FarewellHost() {
  const stage = handoffStage(useFeatureFlagResult('irn-handoff', posthog));
  const onboardingDone = useOnboardingDone();
  const handoffSent = useSettings((state) => state.handoffSent);
  const openedFromNotification = useSession((state) => state.openedFromNotification);
  const splashHidden = useSession((state) => state.splashHidden);
  const interruption = useSession((state) => state.interruption);
  const [dismissed, setDismissed] = useState(false);
  const [notInstalled, setNotInstalled] = useState(false);
  const newAppLive = useNewAppLive(!isIrnApp && stage != null);
  const activeStage = newAppLive ? stage : null;

  useEffect(() => {
    if (activeStage == null) return;
    const nudgeWaits =
      activeStage === 'nudge' && (!onboardingDone || openedFromNotification || !splashHidden);
    if (nudgeWaits) return;
    const claimed = useSession.getState().claimInterruption('handoff');
    if (!claimed && activeStage === 'nudge') return;
    track('handoff_shown', { stage: activeStage, sent: useSettings.getState().handoffSent });
  }, [activeStage, onboardingDone, openedFromNotification, splashHidden]);

  const movedInNewApp = usePrayerLog((state) => MOVED_LOG_KEY in state.log);

  useEffect(() => {
    if (isIrnApp || !movedInNewApp || handoffSent) return;
    const settings = useSettings.getState();
    settings.setNotificationsEnabled(false);
    settings.setLiveActivityEnabled(false);
    settings.markHandoffSent();
    track('handoff_detected');
  }, [movedInNewApp, handoffSent]);

  const transfer = async () => {
    setNotInstalled(false);
    const sent = await sendHandoff();
    track(sent ? 'handoff_sent' : 'handoff_not_installed', { stage: activeStage ?? 'none' });
    if (!sent) {
      setNotInstalled(true);
      return;
    }
    const settings = useSettings.getState();
    settings.setNotificationsEnabled(false);
    settings.setLiveActivityEnabled(false);
    settings.markHandoffSent();
  };

  if (activeStage == null) return null;

  if (activeStage === 'lock') {
    return <FarewellLock sent={handoffSent} notInstalled={notInstalled} onTransfer={transfer} />;
  }

  const close = () => setDismissed(true);
  const visible = interruption === 'handoff' && !dismissed;

  if (handoffSent) {
    return (
      <Sheet visible={visible} onClose={close} title={t('irn.movedDoneTitle')}>
        <AppText size="md" tone="textSecondary">
          {t('irn.movedDoneBody')}
        </AppText>
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          <Button label={t('irn.movedOpen')} fullWidth onPress={openNewApp} />
          <Button label={t('irn.movedClose')} variant="ghost" fullWidth onPress={close} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={close} title={t('irn.movedTitle')}>
      <FarewellSteps notInstalled={notInstalled} onTransfer={transfer} />
      <View style={{ marginTop: spacing.xl }}>
        <Button label={t('irn.movedLater')} variant="ghost" fullWidth onPress={close} />
      </View>
    </Sheet>
  );
}
