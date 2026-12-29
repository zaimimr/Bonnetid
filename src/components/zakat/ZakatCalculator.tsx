import { useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { GroupCard, ValueRow } from '@/components/calculators/GroupCard';
import { AmountRow } from '@/components/zakat/AmountRow';
import { SavedSheet } from '@/components/zakat/SavedSheet';
import { AppText, Badge, Card, Divider, Screen, SegmentedControl } from '@/components/ui';
import { language, t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import {
  DECIMAL_FIELDS,
  EMPTY_ZAKAT_FORM,
  formatAmount,
  GOLD_KARATS,
  zakatFromForm,
  type GoldKarat,
  type NisabBasis,
  type ZakatAmountField,
  type ZakatForm,
  type ZakatSummary,
} from '@/lib/zakat';
import { hitSlop, opacity, spacing } from '@/theme/tokens';

const NO_VALUE = '–';

const FIELD_LABELS: Record<ZakatAmountField, string> = {
  cash: t('zakat.cash'),
  lent: t('zakat.lent'),
  goldGrams: t('zakat.grams'),
  goldPrice: t('zakat.goldPrice'),
  silverGrams: t('zakat.grams'),
  silverPrice: t('zakat.silverPrice'),
  stock: t('zakat.stock'),
  receivables: t('zakat.receivables'),
  investments: t('zakat.investments'),
  debtsDue: t('zakat.debtsDue'),
  instalments: t('zakat.instalments'),
};

const NISAB_OPTIONS: { value: NisabBasis; label: string }[] = [
  { value: 'silver', label: t('zakat.nisabSilver') },
  { value: 'gold', label: t('zakat.nisabGold') },
];

const NISAB_WEIGHTS: Record<NisabBasis, string> = {
  silver: t('zakat.nisabSilverWeight'),
  gold: t('zakat.nisabGoldWeight'),
};

const NISAB_PRICE_FIELDS: Record<NisabBasis, ZakatAmountField> = {
  silver: 'silverPrice',
  gold: 'goldPrice',
};

const KARAT_OPTIONS = GOLD_KARATS.map((karat) => ({
  value: String(karat),
  label: t('zakat.karat', { karat }),
}));

const SEGMENT_PADDING = { paddingHorizontal: spacing.md, paddingVertical: spacing.sm } as const;

function kroner(amount: number): string {
  return t('zakat.kr', { amount: formatAmount(amount, language()) });
}

function SavedButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={hitSlop}
      accessibilityRole="button"
      style={({ pressed }) => ({ padding: spacing.xs, opacity: pressed ? opacity.pressed : 1 })}>
      <AppText weight="semibold" tone="primary">
        {t('zakat.saved')}
      </AppText>
    </Pressable>
  );
}

function ResultCard({ result }: { result: ZakatSummary }) {
  return (
    <Card padding="md" rounded="xl" style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <AppText size="sm" weight="semibold" tone="textSecondary" style={{ flex: 1 }}>
          {t('zakat.yourZakat')}
        </AppText>
        {result.status === 'needsNisab' ? null : (
          <Badge
            label={result.status === 'due' ? t('zakat.overNisab') : t('zakat.underNisab')}
            variant={result.status === 'due' ? 'primary' : 'neutral'}
          />
        )}
      </View>
      <AppText size="xxl" weight="bold" heading tabular>
        {result.status === 'needsNisab' ? t('zakat.enterPrice') : kroner(result.zakat)}
      </AppText>
      <ValueRow label={t('zakat.netWealth')} value={kroner(result.wealth)} />
      <ValueRow
        label={t('zakat.nisab')}
        value={result.nisab === null ? NO_VALUE : kroner(result.nisab)}
      />
    </Card>
  );
}

export function ZakatCalculator() {
  const navigation = useNavigation();
  const [form, setForm] = useState<ZakatForm>(EMPTY_ZAKAT_FORM);
  const [savedOpen, setSavedOpen] = useState(false);

  useEffect(() => {
    track('zakat_opened');
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => <SavedButton onPress={() => setSavedOpen(true)} /> });
  }, [navigation]);

  const result = zakatFromForm(form);
  const row = (field: ZakatAmountField) => (
    <AmountRow
      label={FIELD_LABELS[field]}
      value={form[field]}
      decimals={DECIMAL_FIELDS.includes(field)}
      onChange={(value) => setForm((current) => ({ ...current, [field]: value }))}
    />
  );

  return (
    <Screen scroll edges={[]} keyboardAware header={<ResultCard result={result} />}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        <GroupCard title={t('zakat.nisab')} help={t('zakat.helpNisab')}>
          <View style={SEGMENT_PADDING}>
            <SegmentedControl
              value={form.nisabBasis}
              options={NISAB_OPTIONS}
              onChange={(nisabBasis) => setForm((current) => ({ ...current, nisabBasis }))}
            />
          </View>
          <ValueRow
            padded
            label={NISAB_WEIGHTS[form.nisabBasis]}
            value={result.nisab === null ? NO_VALUE : kroner(result.nisab)}
          />
          <Divider />
          {row(NISAB_PRICE_FIELDS[form.nisabBasis])}
        </GroupCard>

        <GroupCard title={t('zakat.groupMoney')} help={t('zakat.helpMoney')}>
          {row('cash')}
          <Divider />
          {row('lent')}
        </GroupCard>

        <GroupCard title={t('zakat.groupGold')} help={t('zakat.helpGold')}>
          {row('goldGrams')}
          <View style={SEGMENT_PADDING}>
            <SegmentedControl
              value={String(form.goldKarat)}
              options={KARAT_OPTIONS}
              onChange={(karat) =>
                setForm((current) => ({ ...current, goldKarat: Number(karat) as GoldKarat }))
              }
            />
          </View>
          {row('goldPrice')}
          <Divider />
          <ValueRow padded label={t('zakat.estimatedValue')} value={kroner(result.gold)} />
        </GroupCard>

        <GroupCard title={t('zakat.groupSilver')} help={t('zakat.helpSilver')}>
          {row('silverGrams')}
          <Divider />
          {row('silverPrice')}
          <Divider />
          <ValueRow padded label={t('zakat.estimatedValue')} value={kroner(result.silver)} />
        </GroupCard>

        <GroupCard title={t('zakat.groupBusiness')} help={t('zakat.helpBusiness')}>
          {row('stock')}
          <Divider />
          {row('receivables')}
        </GroupCard>

        <GroupCard title={t('zakat.groupOther')} help={t('zakat.helpOther')}>
          {row('investments')}
        </GroupCard>

        <GroupCard title={t('zakat.groupDebts')} help={t('zakat.helpDebts')}>
          {row('debtsDue')}
          <Divider />
          {row('instalments')}
        </GroupCard>
      </View>
      <SavedSheet
        visible={savedOpen}
        onClose={() => setSavedOpen(false)}
        form={form}
        result={result}
        onOpen={setForm}
      />
    </Screen>
  );
}
