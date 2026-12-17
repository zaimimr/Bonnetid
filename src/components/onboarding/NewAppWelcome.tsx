import { Fragment, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, Divider, ListRow } from '@/components/ui';
import { FeedbackSheet } from '@/components/feedback/FeedbackSheet';
import { WhatsNewRow } from '@/components/whatsNew/WhatsNewList';
import { useSupportThread } from '@/hooks/useSupportThread';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import type { WhatsNewItem } from '@/lib/whatsNew';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const ASKED: WhatsNewItem[] = [
  { title: t('onboarding.askedAdhan'), body: t('onboarding.askedAdhanQuote'), icon: 'bell-simple-ringing' },
  { title: t('onboarding.askedJamat'), body: t('onboarding.askedJamatQuote'), icon: 'mosque' },
  { title: t('onboarding.askedWidgets'), body: t('onboarding.askedWidgetsQuote'), icon: 'squares-four' },
  { title: t('onboarding.askedWatch'), body: t('onboarding.askedWatchQuote'), icon: 'watch' },
  { title: t('onboarding.askedQibla'), body: t('onboarding.askedQiblaQuote'), icon: 'compass' },
];

const enter = (delay: number) =>
  FadeInDown.duration(250).delay(delay).reduceMotion(ReduceMotion.System);

export type NewAppWelcomeProps = {
  onNext: () => void;
  carriedOver?: string;
};

export function NewAppWelcome({ onNext, carriedOver }: NewAppWelcomeProps) {
  const theme = useTheme();
  const support = useSupportThread();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <View style={{ flex: 1, gap: spacing.xl }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.xl, paddingBottom: spacing.lg }}
        showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter(0)} style={{ gap: spacing.sm }}>
          <AppText size="lg" weight="semibold" color={theme.colors.primary}>
            {t('onboarding.assalamuAlaikum')}
          </AppText>
          <AppText size="xxl" weight="bold" heading>
            {t('onboarding.newAppTitle')}
          </AppText>
          <AppText size="md" tone="textSecondary">
            {t('onboarding.newAppBody')}
          </AppText>
        </Animated.View>

        {carriedOver != null && (
          <Animated.View entering={enter(40)}>
            <Card padding="xs" rounded="xl">
              <WhatsNewRow
                item={{ title: t('onboarding.carriedOver'), body: carriedOver, icon: 'check-circle' }}
              />
            </Card>
          </Animated.View>
        )}

        <Animated.View entering={enter(80)} style={{ gap: spacing.sm }}>
          <AppText size="lg" weight="bold" heading>
            {t('onboarding.askedTitle')}
          </AppText>
          <Card padding="xs" rounded="xl">
            {ASKED.map((item, index) => (
              <Fragment key={item.title}>
                {index > 0 ? <Divider /> : null}
                <WhatsNewRow item={item} />
              </Fragment>
            ))}
          </Card>
        </Animated.View>

        <Animated.View entering={enter(160)} style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
            <Icon name="heart" size={20} color={theme.colors.primary} weight="fill" />
            <AppText size="md" style={{ flex: 1 }}>
              {t('onboarding.newAppThanks')}
            </AppText>
          </View>
          <Card padding="xs" rounded="xl">
            <ListRow
              title={t('more.sendFeedback')}
              leading={<Icon name="chat-circle-dots" size={20} color={theme.colors.primary} />}
              chevron
              onPress={() => {
                track('new_app_welcome_feedback');
                setFeedbackOpen(true);
              }}
            />
          </Card>
        </Animated.View>
      </ScrollView>

      <View style={{ paddingBottom: spacing.lg }}>
        <Button label={t('onboarding.getStarted')} onPress={onNext} size="lg" fullWidth />
      </View>

      <FeedbackSheet
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        hasTicket={support.hasTicket}
        unread={support.unread}
      />
    </View>
  );
}
