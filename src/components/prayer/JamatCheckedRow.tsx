import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useMosqueJamatPeriods } from '@/api/queries';
import { AppText } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { checkJamatNow } from '@/hooks/useJamatFreshness';
import { formatGregorianShort } from '@/lib/hijri';
import { t } from '@/lib/i18n';
import { checkOverdue } from '@/lib/refreshPolicy';
import { track } from '@/lib/telemetry';
import { formatLocalClock, todayKey } from '@/lib/time';
import { hitSlop, opacity, spacing } from '@/theme/tokens';

export function JamatCheckedRow({ orgNr, now }: { orgNr: string; now: Date }) {
  const queryClient = useQueryClient();
  const clock = useClock();
  const checkedAt = useMosqueJamatPeriods(orgNr).dataUpdatedAt;
  const [checking, setChecking] = useState(false);

  if (!checkedAt || !checkOverdue(now.getTime(), checkedAt)) return null;

  const checked = new Date(checkedAt);
  const checkedClock = clock(formatLocalClock(checked));
  const when =
    todayKey(checked) === todayKey(now)
      ? checkedClock
      : `${formatGregorianShort(checked)} ${checkedClock}`;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        marginTop: spacing.sm,
        minHeight: 44,
      }}>
      <AppText size="sm" tone="textMuted" style={{ flexShrink: 1 }}>
        {t('home.jamatChecked', { when })}
      </AppText>
      <Pressable
        accessibilityRole="button"
        disabled={checking}
        hitSlop={hitSlop}
        onPress={async () => {
          setChecking(true);
          track('jamat_check_tapped');
          await checkJamatNow(queryClient, orgNr);
          setChecking(false);
        }}
        style={({ pressed }) => ({ opacity: pressed || checking ? opacity.pressed : 1 })}>
        <AppText size="sm" weight="semibold" tone="primary">
          {t('home.checkNow')}
        </AppText>
      </Pressable>
    </View>
  );
}
