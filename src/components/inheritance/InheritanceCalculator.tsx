import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText, Card, Divider, Screen, SegmentedControl, Toggle } from '@/components/ui';
import { AmountRow } from '@/components/zakat/AmountRow';
import { language, t } from '@/lib/i18n';
import {
  calculateInheritance,
  distribute,
  formatFraction,
  MAX_HEIR_COUNT,
  MAX_WIVES,
  netEstate,
  type Heir,
  type HeirAmount,
} from '@/lib/inheritance';
import { track } from '@/lib/telemetry';
import { formatAmount, parseAmount } from '@/lib/zakat';
import { spacing } from '@/theme/tokens';

type Gender = 'man' | 'woman';
type AmountField = 'estate' | 'funeral' | 'debts' | 'bequest';
type CountField = 'wives' | 'sons' | 'daughters' | 'brothers' | 'sisters';
type ToggleField = 'husband' | 'father' | 'mother' | 'otherHeirs';

const COUNT_DIGITS = String(MAX_HEIR_COUNT).length;

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'man', label: t('inheritance.man') },
  { value: 'woman', label: t('inheritance.woman') },
];

const AMOUNT_FIELDS: { field: AmountField; label: string }[] = [
  { field: 'estate', label: t('inheritance.estate') },
  { field: 'funeral', label: t('inheritance.funeral') },
  { field: 'debts', label: t('inheritance.debts') },
  { field: 'bequest', label: t('inheritance.bequest') },
];

const HEIR_LABELS: Record<Heir, string> = {
  husband: t('inheritance.husband'),
  wife: t('inheritance.wife'),
  son: t('inheritance.son'),
  daughter: t('inheritance.daughter'),
  father: t('inheritance.father'),
  mother: t('inheritance.mother'),
  brother: t('inheritance.brother'),
  sister: t('inheritance.sister'),
};

function amountText(amount: number): string {
  return formatAmount(amount, language());
}

function kroner(amount: number): string {
  return t('zakat.kr', { amount: amountText(amount) });
}

function ToggleRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
      }}>
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <AppText>{label}</AppText>
        {detail ? (
          <AppText size="sm" tone="textSecondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      <Toggle value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <AppText tone="textSecondary">{label}</AppText>
      <AppText weight="semibold" tabular>
        {value}
      </AppText>
    </View>
  );
}

function HeirRow({ row }: { row: HeirAmount }) {
  const label =
    row.count > 1
      ? t('inheritance.counted', { label: HEIR_LABELS[row.heir], count: row.count })
      : HEIR_LABELS[row.heir];
  return (
    <View style={{ gap: spacing.xxs }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.md }}>
        <AppText style={{ flexGrow: 1 }}>{label}</AppText>
        {row.blocked ? (
          <AppText tone="textSecondary">{t('inheritance.blocked')}</AppText>
        ) : (
          <>
            <AppText weight="semibold" tabular>
              {formatFraction(row.share)}
            </AppText>
            <AppText weight="semibold" tabular>
              {kroner(row.amount)}
            </AppText>
          </>
        )}
      </View>
      {row.count > 1 && !row.blocked ? (
        <AppText size="sm" tone="textSecondary" tabular>
          {t('inheritance.each', {
            fraction: formatFraction(row.each),
            amount: amountText(row.eachAmount),
          })}
        </AppText>
      ) : null}
    </View>
  );
}

export function InheritanceCalculator() {
  const [gender, setGender] = useState<Gender>('man');
  const [amounts, setAmounts] = useState<Partial<Record<AmountField, string>>>({});
  const [counts, setCounts] = useState<Partial<Record<CountField, string>>>({});
  const [toggles, setToggles] = useState<Partial<Record<ToggleField, boolean>>>({});

  useEffect(() => {
    track('inheritance_opened');
  }, []);

  const count = (field: CountField) => parseAmount(counts[field] ?? '');
  const on = (field: ToggleField) => toggles[field] === true;
  const setCount = (field: CountField, max: number) => (value: string) =>
    setCounts((current) => ({
      ...current,
      [field]: value === '' ? '' : String(Math.min(max, parseAmount(value.slice(0, COUNT_DIGITS)))),
    }));
  const setToggle = (field: ToggleField) => (value: boolean) =>
    setToggles((current) => ({ ...current, [field]: value }));

  const estate = netEstate({
    estate: parseAmount(amounts.estate ?? ''),
    funeral: parseAmount(amounts.funeral ?? ''),
    debts: parseAmount(amounts.debts ?? ''),
    bequest: parseAmount(amounts.bequest ?? ''),
  });
  const result = calculateInheritance({
    husband: gender === 'woman' && on('husband'),
    wives: gender === 'man' ? count('wives') : 0,
    sons: count('sons'),
    daughters: count('daughters'),
    father: on('father'),
    mother: on('mother'),
    brothers: count('brothers'),
    sisters: count('sisters'),
    otherHeirs: on('otherHeirs'),
  });
  const rows = result.status === 'ok' ? distribute(estate.net, result.shares) : [];

  const headline =
    result.status === 'ok'
      ? t('inheritance.toDistribute', { amount: amountText(estate.net) })
      : result.status === 'scholar'
        ? t('inheritance.askScholar')
        : t('inheritance.enterHeirs');

  return (
    <Screen scroll edges={[]} keyboardAware>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        <Card rounded="xl" style={{ gap: spacing.md }}>
          <AppText size="xxl" weight="bold" heading>
            {headline}
          </AppText>
          {result.status === 'scholar' ? (
            <AppText tone="textSecondary">{t('inheritance.notCalculated')}</AppText>
          ) : null}
          {result.status === 'ok' && estate.bequest > 0 ? (
            <SummaryRow label={t('inheritance.bequestApplied')} value={kroner(estate.bequest)} />
          ) : null}
          {rows.map((row) => (
            <HeirRow key={row.heir} row={row} />
          ))}
          {result.status === 'ok' && result.adjustment ? (
            <AppText size="sm" tone="textSecondary">
              {result.adjustment === 'awl' ? t('inheritance.awl') : t('inheritance.radd')}
            </AppText>
          ) : null}
        </Card>

        <Card padding="sm" rounded="xl">
          {AMOUNT_FIELDS.map(({ field, label }, index) => (
            <View key={field}>
              {index > 0 ? <Divider /> : null}
              <AmountRow
                label={label}
                value={amounts[field] ?? ''}
                onChange={(value) => setAmounts((current) => ({ ...current, [field]: value }))}
              />
            </View>
          ))}
        </Card>

        <Card padding="sm" rounded="xl">
          <View style={{ gap: spacing.sm, padding: spacing.md, paddingTop: spacing.sm }}>
            <AppText size="sm" weight="semibold" tone="textSecondary">
              {t('inheritance.deceased')}
            </AppText>
            <SegmentedControl value={gender} options={GENDER_OPTIONS} onChange={setGender} />
          </View>
          {gender === 'woman' ? (
            <ToggleRow
              label={t('inheritance.husband')}
              value={on('husband')}
              onChange={setToggle('husband')}
            />
          ) : (
            <AmountRow
              label={t('inheritance.wives')}
              value={counts.wives ?? ''}
              onChange={setCount('wives', MAX_WIVES)}
            />
          )}
          <Divider />
          <AmountRow
            label={t('inheritance.sons')}
            value={counts.sons ?? ''}
            onChange={setCount('sons', MAX_HEIR_COUNT)}
          />
          <Divider />
          <AmountRow
            label={t('inheritance.daughters')}
            value={counts.daughters ?? ''}
            onChange={setCount('daughters', MAX_HEIR_COUNT)}
          />
          <Divider />
          <ToggleRow label={t('inheritance.father')} value={on('father')} onChange={setToggle('father')} />
          <Divider />
          <ToggleRow label={t('inheritance.mother')} value={on('mother')} onChange={setToggle('mother')} />
          <Divider />
          <AmountRow
            label={t('inheritance.brothers')}
            value={counts.brothers ?? ''}
            onChange={setCount('brothers', MAX_HEIR_COUNT)}
          />
          <Divider />
          <AmountRow
            label={t('inheritance.sisters')}
            value={counts.sisters ?? ''}
            onChange={setCount('sisters', MAX_HEIR_COUNT)}
          />
          <Divider />
          <ToggleRow
            label={t('inheritance.otherHeirs')}
            detail={t('inheritance.otherHeirsList')}
            value={on('otherHeirs')}
            onChange={setToggle('otherHeirs')}
          />
        </Card>

        <View style={{ gap: spacing.xs, paddingHorizontal: spacing.md }}>
          <AppText size="sm" tone="textSecondary">
            {t('inheritance.school')}
          </AppText>
          <AppText size="sm" tone="textSecondary">
            {t('inheritance.law')}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}
