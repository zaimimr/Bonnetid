import { View } from 'react-native';
import { AppText, Button } from '@/components/ui';
import { fastAnswer } from '@/lib/fastKaza';
import { t } from '@/lib/i18n';
import { useFastKaza } from '@/store/fastKaza';
import { spacing } from '@/theme/tokens';

export function FastedTodayRow({ todayIso }: { todayIso: string }) {
  const answer = useFastKaza((state) => fastAnswer(state.kaza, todayIso));
  const setDay = useFastKaza((state) => state.setDay);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: spacing.sm,
        rowGap: spacing.sm,
      }}>
      <AppText weight="medium" style={{ flexGrow: 1, flexShrink: 1 }}>
        {t('tracker.fastedTodayQuestion')}
      </AppText>
      <Button
        label={t('inheritance.yes')}
        size="sm"
        variant={answer === 'fasted' ? 'primary' : 'secondary'}
        onPress={() => setDay(todayIso, true)}
      />
      <Button
        label={t('inheritance.no')}
        size="sm"
        variant={answer === 'notFasted' ? 'primary' : 'secondary'}
        onPress={() => setDay(todayIso, false)}
      />
    </View>
  );
}
