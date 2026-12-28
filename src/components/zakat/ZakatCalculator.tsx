import { Fragment, useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { AppText, Card, Divider, Screen, SegmentedControl, TextField } from '@/components/ui';
import { useFontScale } from '@/hooks/useFontScale';
import { language, t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import {
  calculateZakat,
  formatAmount,
  nisabAmount,
  parseAmount,
  sanitizeAmount,
  ZAKAT_ASSETS,
  type NisabBasis,
  type ZakatAsset,
} from '@/lib/zakat';
import { spacing } from '@/theme/tokens';

type Field = ZakatAsset | 'debts' | NisabBasis;

const FIELD_WIDTH = 140;
const NARROW_WIDTH = 360;

const ASSET_LABELS: Record<ZakatAsset, string> = {
  cash: t('zakat.cash'),
  bank: t('zakat.bank'),
  gold: t('zakat.gold'),
  silver: t('zakat.silver'),
  investments: t('zakat.investments'),
  receivables: t('zakat.receivables'),
};

const NISAB_OPTIONS: { value: NisabBasis; label: string }[] = [
  { value: 'gold', label: t('zakat.nisabGold') },
  { value: 'silver', label: t('zakat.nisabSilver') },
  { value: 'amount', label: t('zakat.nisabAmount') },
];

const NISAB_LABELS: Record<NisabBasis, string> = {
  gold: t('zakat.goldPrice'),
  silver: t('zakat.silverPrice'),
  amount: t('zakat.nisabOwn'),
};

function kroner(amount: number): string {
  return t('zakat.kr', { amount: formatAmount(amount, language()) });
}

function AmountRow({
  label,
  value,
  decimals = false,
  onChange,
}: {
  label: string;
  value: string;
  decimals?: boolean;
  onChange: (value: string) => void;
}) {
  const { isStacked } = useFontScale();
  const { width } = useWindowDimensions();
  const stacked = isStacked || width < NARROW_WIDTH;
  return (
    <View
      style={{
        flexDirection: stacked ? 'column' : 'row',
        alignItems: stacked ? 'stretch' : 'center',
        gap: stacked ? spacing.xs : spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
      }}>
      <AppText style={stacked ? undefined : { flex: 1 }}>{label}</AppText>
      <View style={stacked ? undefined : { width: FIELD_WIDTH }}>
        <TextField
          value={value}
          onChangeText={(text) => onChange(sanitizeAmount(text, decimals))}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          placeholder="0"
          accessibilityLabel={label}
        />
      </View>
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

export function ZakatCalculator() {
  const [values, setValues] = useState<Partial<Record<Field, string>>>({});
  const [basis, setBasis] = useState<NisabBasis>('gold');

  useEffect(() => {
    track('zakat_opened');
  }, []);

  const text = (field: Field) => values[field] ?? '';
  const set = (field: Field) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const result = calculateZakat({
    assets: Object.fromEntries(ZAKAT_ASSETS.map((asset) => [asset, parseAmount(text(asset))])),
    debts: parseAmount(text('debts')),
    nisab: nisabAmount(basis, parseAmount(text(basis))),
  });

  const headline =
    result.status === 'due'
      ? t('zakat.zakatDue', { amount: formatAmount(result.zakat, language()) })
      : result.status === 'below'
        ? t('zakat.belowNisab')
        : t('zakat.enterNisab');

  return (
    <Screen scroll edges={[]} keyboardAware>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        <Card rounded="xl" style={{ gap: spacing.md }}>
          <AppText size="xxl" weight="bold" heading>
            {headline}
          </AppText>
          <SummaryRow label={t('zakat.wealth')} value={kroner(result.wealth)} />
          {result.nisab !== null ? (
            <SummaryRow label={t('zakat.nisab')} value={kroner(result.nisab)} />
          ) : null}
        </Card>

        <Card padding="sm" rounded="xl">
          {ZAKAT_ASSETS.map((asset, index) => (
            <Fragment key={asset}>
              {index > 0 ? <Divider /> : null}
              <AmountRow label={ASSET_LABELS[asset]} value={text(asset)} onChange={set(asset)} />
            </Fragment>
          ))}
          <Divider />
          <AmountRow label={t('zakat.debts')} value={text('debts')} onChange={set('debts')} />
        </Card>

        <Card padding="sm" rounded="xl" style={{ gap: spacing.sm }}>
          <View style={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
            <AppText size="sm" weight="semibold" tone="textSecondary">
              {t('zakat.nisab')}
            </AppText>
            <SegmentedControl value={basis} options={NISAB_OPTIONS} onChange={setBasis} />
          </View>
          <AmountRow
            label={NISAB_LABELS[basis]}
            value={text(basis)}
            decimals={basis !== 'amount'}
            onChange={set(basis)}
          />
        </Card>
      </View>
    </Screen>
  );
}
