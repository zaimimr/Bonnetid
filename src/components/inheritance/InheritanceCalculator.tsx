import { Fragment, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GroupCard, ValueRow } from '@/components/calculators/GroupCard';
import { Icon } from '@/components/icons';
import { AppText, Card, Divider, Screen, SegmentedControl, Toggle } from '@/components/ui';
import { AmountRow } from '@/components/zakat/AmountRow';
import { language, t } from '@/lib/i18n';
import {
  assessInheritance,
  controlQuestions,
  distribute,
  formatFraction,
  heirInput,
  MAX_HEIR_COUNT,
  MAX_WIVES,
  netEstate,
  type Assessment,
  type ControlAnswers,
  type ControlFix,
  type ControlQuestion,
  type Deceased,
  type Estate,
  type Heir,
  type HeirAmount,
  type ScholarReason,
  type ShareRule,
} from '@/lib/inheritance';
import { track } from '@/lib/telemetry';
import { formatAmount, parseAmount } from '@/lib/zakat';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { hitSlop, opacity, spacing } from '@/theme/tokens';

type AmountField = 'estate' | 'funeral' | 'debts' | 'bequest';
type CountField = 'wives' | 'sons' | 'daughters' | 'brothers' | 'sisters';
type ToggleField = 'husband' | 'father' | 'mother';
type Answer = 'yes' | 'no' | 'unanswered';

const STEPPER_ICON_SIZE = 28;
const STEPPER_VALUE_WIDTH = 28;
const ROW_PADDING = { paddingHorizontal: spacing.md, paddingVertical: spacing.sm } as const;

const DECEASED_OPTIONS: { value: Deceased | 'unanswered'; label: string }[] = [
  { value: 'man', label: t('inheritance.man') },
  { value: 'woman', label: t('inheritance.woman') },
];

const ANSWER_OPTIONS: { value: Answer; label: string }[] = [
  { value: 'yes', label: t('inheritance.yes') },
  { value: 'no', label: t('inheritance.no') },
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

const QUESTION_LABELS: Record<ControlQuestion, string> = {
  fatherAlive: t('inheritance.qFatherAlive'),
  motherAlive: t('inheritance.qMotherAlive'),
  allAlive: t('inheritance.qAllAlive'),
  childDiedBefore: t('inheritance.qChildDiedBefore'),
  fullSiblings: t('inheritance.qFullSiblings'),
  allMuslim: t('inheritance.qAllMuslim'),
  otherRelatives: t('inheritance.qOtherRelatives'),
};

const FIX_LABELS: Record<ControlFix, string> = {
  addFather: t('inheritance.fixAddFather'),
  addMother: t('inheritance.fixAddMother'),
  removeDead: t('inheritance.fixRemoveDead'),
};

const REASON_LABELS: Record<ScholarReason, string> = {
  otherHeirs: t('inheritance.reasonOtherHeirs'),
  halfSiblings: t('inheritance.reasonHalfSiblings'),
  nonMuslimHeir: t('inheritance.reasonNonMuslimHeir'),
  grandchildren: t('inheritance.reasonGrandchildren'),
  daughtersWithSiblings: t('inheritance.reasonDaughtersWithSiblings'),
  spouseOnly: t('inheritance.reasonSpouseOnly'),
  bothSpouses: t('inheritance.notCalculated'),
};

const RULE_LABELS: Record<ShareRule, string> = {
  husbandHalf: t('inheritance.ruleHusbandHalf'),
  husbandQuarter: t('inheritance.ruleHusbandQuarter'),
  wifeQuarter: t('inheritance.ruleWifeQuarter'),
  wifeEighth: t('inheritance.ruleWifeEighth'),
  motherSixthChildren: t('inheritance.ruleMotherSixthChildren'),
  motherSixthSiblings: t('inheritance.ruleMotherSixthSiblings'),
  motherThird: t('inheritance.ruleMotherThird'),
  motherThirdOfRemainder: t('inheritance.ruleMotherThirdOfRemainder'),
  fatherSixth: t('inheritance.ruleFatherSixth'),
  fatherSixthPlusRemainder: t('inheritance.ruleFatherSixthPlusRemainder'),
  fatherRemainder: t('inheritance.ruleFatherRemainder'),
  daughterHalf: t('inheritance.ruleDaughterHalf'),
  daughtersTwoThirds: t('inheritance.ruleDaughtersTwoThirds'),
  daughterWithSon: t('inheritance.ruleDaughterWithSon'),
  sonRemainder: t('inheritance.ruleSonRemainder'),
  sonWithDaughter: t('inheritance.ruleSonWithDaughter'),
  sisterHalf: t('inheritance.ruleSisterHalf'),
  sistersTwoThirds: t('inheritance.ruleSistersTwoThirds'),
  sisterWithBrother: t('inheritance.ruleSisterWithBrother'),
  brotherRemainder: t('inheritance.ruleBrotherRemainder'),
  brotherWithSister: t('inheritance.ruleBrotherWithSister'),
  blockedBySon: t('inheritance.ruleBlockedBySon'),
  blockedByFather: t('inheritance.ruleBlockedByFather'),
};

function amountText(amount: number): string {
  return formatAmount(amount, language());
}

function kroner(amount: number): string {
  return t('zakat.kr', { amount: amountText(amount) });
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={[ROW_PADDING, { flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <Toggle value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'minus-circle' | 'plus-circle';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ opacity: disabled ? opacity.disabled : pressed ? opacity.pressed : 1 })}>
      <Icon name={icon} size={STEPPER_ICON_SIZE} color={theme.colors.primary} />
    </Pressable>
  );
}

function StepperRow({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={[ROW_PADDING, { flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <StepButton
        icon="minus-circle"
        label={t('inheritance.fewer', { label })}
        disabled={value <= 0}
        onPress={() => onChange(value - 1)}
      />
      <AppText weight="semibold" tabular align="center" style={{ minWidth: STEPPER_VALUE_WIDTH }}>
        {String(value)}
      </AppText>
      <StepButton
        icon="plus-circle"
        label={t('inheritance.more', { label })}
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

function QuestionRow({
  question,
  answer,
  onAnswer,
}: {
  question: ControlQuestion;
  answer: boolean | undefined;
  onAnswer: (answer: boolean) => void;
}) {
  return (
    <View style={[ROW_PADDING, { gap: spacing.sm }]}>
      <AppText>{QUESTION_LABELS[question]}</AppText>
      <SegmentedControl
        value={answer === undefined ? 'unanswered' : answer ? 'yes' : 'no'}
        options={ANSWER_OPTIONS}
        onChange={(value) => onAnswer(value === 'yes')}
      />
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
        <AppText weight="medium" style={{ flexGrow: 1 }}>
          {label}
        </AppText>
        {row.blocked ? null : (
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
      <AppText size="sm" tone="textSecondary">
        {RULE_LABELS[row.rule]}
      </AppText>
    </View>
  );
}

function headline(assessment: Assessment, estate: Estate): string {
  if (assessment.status === 'ok') return t('inheritance.toDistribute', { amount: amountText(estate.net) });
  if (assessment.status === 'scholar') return t('inheritance.askScholar');
  if (assessment.status === 'fix') return t('inheritance.fixHeirs');
  if (assessment.status === 'questions') return t('inheritance.answerQuestions');
  return t('inheritance.enterHeirs');
}

function ResultCard({ assessment, estate }: { assessment: Assessment; estate: Estate }) {
  const rows = assessment.status === 'ok' ? distribute(estate.net, assessment.shares) : [];
  return (
    <Card rounded="xl" style={{ gap: spacing.md }}>
      <AppText size="xxl" weight="bold" heading>
        {headline(assessment, estate)}
      </AppText>
      {assessment.status === 'scholar' ? (
        <AppText tone="textSecondary">{REASON_LABELS[assessment.reason]}</AppText>
      ) : null}
      {assessment.status === 'fix'
        ? assessment.fixes.map((fix) => (
            <AppText key={fix} tone="textSecondary">
              {FIX_LABELS[fix]}
            </AppText>
          ))
        : null}
      {assessment.status === 'ok' && estate.bequest > 0 ? (
        <ValueRow label={t('inheritance.bequestApplied')} value={kroner(estate.bequest)} />
      ) : null}
      {rows.map((row) => (
        <HeirRow key={row.heir} row={row} />
      ))}
      {assessment.status === 'ok' && assessment.adjustment ? (
        <AppText size="sm" tone="textSecondary">
          {assessment.adjustment === 'awl' ? t('inheritance.awl') : t('inheritance.radd')}
        </AppText>
      ) : null}
    </Card>
  );
}

export function InheritanceCalculator() {
  const madhhab = useSettings((state) => state.madhhab);
  const [deceased, setDeceased] = useState<Deceased | null>(null);
  const [amounts, setAmounts] = useState<Partial<Record<AmountField, string>>>({});
  const [counts, setCounts] = useState<Partial<Record<CountField, number>>>({});
  const [toggles, setToggles] = useState<Partial<Record<ToggleField, boolean>>>({});
  const [answers, setAnswers] = useState<ControlAnswers>({});

  useEffect(() => {
    track('inheritance_opened');
  }, []);

  const count = (field: CountField) => counts[field] ?? 0;
  const on = (field: ToggleField) => toggles[field] === true;
  const stepper = (field: CountField, label: string, max: number) => (
    <StepperRow
      label={label}
      value={count(field)}
      max={max}
      onChange={(value) => setCounts((current) => ({ ...current, [field]: value }))}
    />
  );
  const toggle = (field: ToggleField, label: string) => (
    <ToggleRow
      label={label}
      value={on(field)}
      onChange={(value) => setToggles((current) => ({ ...current, [field]: value }))}
    />
  );

  const estate = netEstate({
    estate: parseAmount(amounts.estate ?? ''),
    funeral: parseAmount(amounts.funeral ?? ''),
    debts: parseAmount(amounts.debts ?? ''),
    bequest: parseAmount(amounts.bequest ?? ''),
  });
  const heirs = heirInput(deceased ?? 'man', {
    husband: on('husband'),
    wives: count('wives'),
    sons: count('sons'),
    daughters: count('daughters'),
    father: on('father'),
    mother: on('mother'),
    brothers: count('brothers'),
    sisters: count('sisters'),
    otherHeirs: false,
  });
  const questions = controlQuestions(heirs);
  const assessment = assessInheritance(heirs, answers);

  return (
    <Screen scroll edges={[]} keyboardAware>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        <GroupCard title={t('inheritance.deceased')}>
          <View style={ROW_PADDING}>
            <SegmentedControl
              value={deceased ?? 'unanswered'}
              options={DECEASED_OPTIONS}
              onChange={(value) => {
                if (value !== 'unanswered') setDeceased(value);
              }}
            />
          </View>
        </GroupCard>

        {deceased === null ? null : (
          <>
            <GroupCard title={t('inheritance.groupEstate')}>
              {AMOUNT_FIELDS.map(({ field, label }, index) => (
                <Fragment key={field}>
                  {index > 0 ? <Divider /> : null}
                  <AmountRow
                    label={label}
                    value={amounts[field] ?? ''}
                    onChange={(value) => setAmounts((current) => ({ ...current, [field]: value }))}
                  />
                </Fragment>
              ))}
            </GroupCard>

            <GroupCard title={t('inheritance.groupHeirs')}>
              {deceased === 'woman'
                ? toggle('husband', t('inheritance.husband'))
                : stepper('wives', t('inheritance.wives'), MAX_WIVES)}
              <Divider />
              {stepper('sons', t('inheritance.sons'), MAX_HEIR_COUNT)}
              <Divider />
              {stepper('daughters', t('inheritance.daughters'), MAX_HEIR_COUNT)}
              <Divider />
              {toggle('father', t('inheritance.father'))}
              <Divider />
              {toggle('mother', t('inheritance.mother'))}
              <Divider />
              {stepper('brothers', t('inheritance.brothers'), MAX_HEIR_COUNT)}
              <Divider />
              {stepper('sisters', t('inheritance.sisters'), MAX_HEIR_COUNT)}
            </GroupCard>

            {questions.length > 0 ? (
              <GroupCard title={t('inheritance.groupQuestions')}>
                {questions.map((question, index) => (
                  <Fragment key={question}>
                    {index > 0 ? <Divider /> : null}
                    <QuestionRow
                      question={question}
                      answer={answers[question]}
                      onAnswer={(answer) => setAnswers((current) => ({ ...current, [question]: answer }))}
                    />
                  </Fragment>
                ))}
              </GroupCard>
            ) : null}

            <ResultCard assessment={assessment} estate={estate} />
          </>
        )}

        <View style={{ gap: spacing.xs, paddingHorizontal: spacing.md }}>
          <AppText size="sm" tone="textSecondary">
            {madhhab && madhhab !== 'hanafi'
              ? t('inheritance.schoolOther', { school: t(`settings.madhhabs.${madhhab}`) })
              : t('inheritance.school')}
          </AppText>
          <AppText size="sm" tone="textSecondary">
            {t('inheritance.law')}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}
