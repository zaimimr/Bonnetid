import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus, Keyboard, View } from 'react-native';
import { language, t } from '@/lib/i18n';
import { Button, Sheet } from '@/components/ui';
import { SurveyQuestionView } from './SurveyQuestionView';
import {
  acceptsTap,
  answersOnTap,
  localizeQuestion,
  nextQuestionIndex,
  pickSurvey,
  responseProperties,
  type FlowQuestion,
  type FlowSurvey,
  type SurveyAnswer,
} from '@/lib/surveyFlow';
import { analyticsActive, posthog } from '@/lib/telemetry';
import { useSession } from '@/store/session';
import { useOnboardingDone, useSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';

const SURVEY_DELAY_MS = 4000;

let surveyChecked = false;
let shownAt = 0;

function isAnswered(question: FlowQuestion, answer: SurveyAnswer): boolean {
  if (question.optional || question.type === 'link') return true;
  if (answer == null) return false;
  if (typeof answer === 'string') return answer.trim().length > 0;
  if (Array.isArray(answer)) return answer.length > 0;
  return true;
}

export function SurveyHost() {
  const onboardingDone = useOnboardingDone();
  const openedFromNotification = useSession((state) => state.openedFromNotification);
  const markSurveySeen = useSettings((state) => state.markSurveySeen);
  const [survey, setSurvey] = useState<FlowSurvey | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, SurveyAnswer>>({});
  const [finished, setFinished] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!analyticsActive || !onboardingDone || openedFromNotification || surveyChecked) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      if (surveyChecked || useSession.getState().interruption != null || Keyboard.isVisible()) return;
      surveyChecked = true;
      try {
        const surveys = (await posthog.getSurveys()) as unknown as FlowSurvey[];
        const picked = pickSurvey(
          surveys,
          useSettings.getState().seenSurveys,
          (key) => posthog.getFeatureFlagResult(key)?.enabled === true,
        );
        if (!picked || AppState.currentState !== 'active') return;
        if (!useSession.getState().claimInterruption('survey')) return;
        posthog.capture('survey shown', { $survey_id: picked.id, $survey_name: picked.name });
        shownAt = Date.now();
        setSurvey(picked);
      } catch {
        return;
      }
    };
    const arm = (state: AppStateStatus) => {
      clearTimeout(timer);
      if (state === 'active') timer = setTimeout(check, SURVEY_DELAY_MS);
    };
    arm(AppState.currentState);
    const subscription = AppState.addEventListener('change', arm);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [onboardingDone, openedFromNotification]);

  if (!survey) return null;

  const question = localizeQuestion(survey.questions[index], language());
  const answer = answers[index] ?? null;
  const isLast = nextQuestionIndex(survey, index, answer) === 'end';
  const onTap = answersOnTap(question);

  const close = () => {
    if (!acceptsTap(shownAt, Date.now())) return;
    if (!finished) {
      posthog.capture('survey dismissed', { $survey_id: survey.id, $survey_name: survey.name });
    }
    markSurveySeen(survey.id);
    setClosed(true);
  };

  const advance = (value: SurveyAnswer) => {
    const all = value == null ? answers : { ...answers, [index]: value };
    setAnswers(all);
    const next = nextQuestionIndex(survey, index, value);
    if (next !== 'end') {
      setIndex(next);
      return;
    }
    posthog.capture('survey sent', responseProperties(survey, all) as Parameters<typeof posthog.capture>[1]);
    markSurveySeen(survey.id);
    setFinished(true);
  };

  return (
    <Sheet
      visible={!closed}
      onClose={close}
      title={finished ? t('feedback.thanksForYourAnswer') : question.question}
      backdropCloses={false}>
      {finished ? (
        <Button label={t('feedback.close')} fullWidth onPress={close} />
      ) : (
        <View style={{ gap: spacing.xl }}>
          <SurveyQuestionView
            question={question}
            value={answer}
            onChange={(value) => {
              if (!acceptsTap(shownAt, Date.now())) return;
              if (onTap) advance(value);
              else setAnswers((current) => ({ ...current, [index]: value }));
            }}
          />
          {(!onTap || question.optional) && (
            <Button
              label={question.buttonText ?? (isLast ? t('feedback.send') : t('feedback.next'))}
              fullWidth
              disabled={!isAnswered(question, answer)}
              onPress={() => advance(answer)}
            />
          )}
        </View>
      )}
    </Sheet>
  );
}
