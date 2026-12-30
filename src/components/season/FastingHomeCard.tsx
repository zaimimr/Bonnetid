import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, mirrored } from '@/components/ui';
import { FastedTodayRow } from '@/components/season/FastedTodayRow';
import { useRamadanFasts } from '@/hooks/useRamadanFasts';
import { fastingCard } from '@/lib/fastKaza';
import { t, tCount } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useFastKaza } from '@/store/fastKaza';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const UNDO_MS = 6000;
const ACTION_HEIGHT = 44;

export function FastingHomeCard({ now }: { now: Date }) {
  const theme = useTheme();
  const router = useRouter();
  const fasts = useRamadanFasts(now);
  const kaza = useFastKaza((state) => state.kaza);
  const madeUp = useFastKaza((state) => state.madeUp);
  const removeMadeUp = useFastKaza((state) => state.removeMadeUp);
  const [undoIso, setUndoIso] = useState<string | null>(null);

  useEffect(() => {
    if (undoIso == null) return;
    const timer = setTimeout(() => setUndoIso(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undoIso]);

  const undoPending = undoIso === fasts.todayIso;
  const card = fastingCard(kaza, fasts, fasts.todayIso);
  if (card.kind === 'hidden') return null;

  const owedText =
    card.owed > 0 ? tCount('tracker.daysOwed', card.owed) : t('tracker.noDaysOwed');

  return (
    <Card
      rounded="xl"
      padding="lg"
      onPress={() => {
        track('fasting_card_opened', { ramadan: card.kind === 'ramadan' });
        router.push('/fasting');
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="lantern" size={18} color={theme.colors.primary} />
        <AppText size="sm" weight="medium" tone="textSecondary" style={{ flex: 1 }}>
          {t('tracker.fasting')}
        </AppText>
        <Icon name="caret-right" size={16} color={theme.colors.textMuted} style={mirrored} />
      </View>

      {card.kind === 'ramadan' ? (
        <View style={{ marginTop: spacing.md, gap: spacing.md }}>
          <FastedTodayRow todayIso={fasts.todayIso} />
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: spacing.md,
              rowGap: spacing.xxs,
            }}>
            <AppText size="sm" tone="textSecondary" tabular>
              {tCount('tracker.daysFasted', card.fasted)}
            </AppText>
            <AppText size="sm" tone="textSecondary" tabular>
              {owedText}
            </AppText>
          </View>
        </View>
      ) : (
        <View style={{ marginTop: spacing.sm, gap: spacing.md }}>
          <AppText size="xl" weight="bold" heading>
            {owedText}
          </AppText>
          {undoPending ? (
            <Button
              label={t('prayer.undo')}
              variant="secondary"
              fullWidth
              onPress={() => {
                removeMadeUp(fasts.todayIso);
                setUndoIso(null);
              }}
            />
          ) : card.madeUpToday ? (
            <View
              style={{
                minHeight: ACTION_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: spacing.sm,
              }}>
              <Icon name="check-circle" weight="fill" size={18} color={theme.colors.primary} />
              <AppText weight="medium" tone="textSecondary">
                {t('tracker.fastedTodayDone')}
              </AppText>
            </View>
          ) : (
            card.canMakeUpToday && (
              <Button
                label={t('tracker.fastedToday')}
                fullWidth
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  madeUp(fasts.todayIso);
                  setUndoIso(fasts.todayIso);
                  track('fast_made_up', { source: 'home' });
                }}
              />
            )
          )}
        </View>
      )}
    </Card>
  );
}
