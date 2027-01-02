import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Device from 'expo-device';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import { AppText, Button, Card, SegmentedControl, Screen, TextField } from '@/components/ui';
import { useRefresh } from '@/hooks/useRefresh';
import { useSupportThread } from '@/hooks/useSupportThread';
import { registerSupportPush } from '@/lib/notifications';
import { formatFeedback, type FeedbackKind } from '@/lib/supportApi';
import { appVersion, track } from '@/lib/telemetry';
import { intlLocale, t } from '@/lib/i18n';
import { useActiveLocation, useActiveMosque, useIsCalculatedMode } from '@/store/settings';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const KINDS: { value: Exclude<FeedbackKind, 'Feil tid'>; label: string }[] = [
  { value: 'Feil', label: t('feedback.bug') },
  { value: 'Forslag', label: t('feedback.idea') },
  { value: 'Ros', label: t('feedback.praise') },
  { value: 'Annet', label: t('feedback.other') },
];

const timeFormat = new Intl.DateTimeFormat(intlLocale(), {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

let draft = '';

type Status = 'idle' | 'sending' | 'thread' | 'slack' | 'failed';

export default function FeedbackScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { messages, unread, hasTicket, send, markRead } = useSupportThread();
  const { refreshing, onRefresh } = useRefresh();
  const location = useActiveLocation();
  const calculated = useIsCalculatedMode();
  const mosque = useActiveMosque();
  const report = useLocalSearchParams<{ mosque?: string; orgNr?: string; times?: string; text?: string }>();
  const reporting = report.mosque != null;
  const [kind, setKind] = useState<FeedbackKind>(reporting ? 'Feil tid' : report.text ? 'Feil' : 'Forslag');
  const [text, setText] = useState(reporting ? '' : report.text || draft);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');

  useEffect(() => {
    track('feedback_opened', { source: reporting ? 'mosque' : 'app' });
  }, [reporting]);

  useEffect(() => {
    if (unread === 0) return;
    void markRead().then(() =>
      setStatus((current) => (current === 'thread' || current === 'slack' ? 'idle' : current)),
    );
  }, [unread, markRead]);

  const submit = async () => {
    if (status === 'sending') return;
    setStatus('sending');
    const message = reporting
      ? formatFeedback(kind, text, {
          moské: report.mosque ?? '',
          orgnr: report.orgNr ?? '',
          'viste tider': report.times ?? '',
          versjon: appVersion(),
          plattform: `${Platform.OS} ${Platform.Version}`,
        })
      : hasTicket
      ? text.trim()
      : formatFeedback(kind, text, {
          versjon: appVersion(),
          plattform: `${Platform.OS} ${Platform.Version}`,
          enhet: Device.modelName ?? 'ukjent',
          sted: location.name,
          tider: calculated ? 'beregnet' : mosque ? `moské (${mosque.name})` : 'kommune',
        });
    const outcome = await send(message, email.trim() || null);
    if (outcome === 'failed') {
      track('feedback_failed');
      setStatus('failed');
      return;
    }
    track('feedback_sent', { kind, channel: outcome });
    setText('');
    draft = '';
    setStatus(outcome);
    if (outcome === 'thread') registerSupportPush(true).catch(() => {});
  };

  if (status === 'thread' || status === 'slack') {
    return (
      <Screen edges={['bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
          <Icon name="check-circle" size={72} color={theme.colors.success} />
          <AppText size="xl" weight="semibold" align="center">
            {t('feedback.thanksForYourFeedback')}
          </AppText>
          {status === 'thread' && (
            <AppText tone="textSecondary" align="center">
              {t('feedback.weWillReplyHere')}
            </AppText>
          )}
        </View>
        <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
          <Button label={t('feedback.done')} fullWidth onPress={() => router.back()} />
          <Button label={t('feedback.sendAnother')} variant="ghost" fullWidth onPress={() => setStatus('idle')} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]} refreshing={refreshing} onRefresh={hasTicket ? onRefresh : undefined}>
      <View style={{ gap: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.xl }}>
        {messages.length > 0 && (
          <Card rounded="xl" style={{ gap: spacing.sm }}>
            {messages.map((message) => {
              const mine = message.authorType === 'customer';
              return (
                <View
                  key={message.id}
                  style={{
                    alignSelf: mine ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    backgroundColor: mine ? theme.colors.primarySoft : theme.colors.surfaceSunken,
                    borderRadius: radius.lg,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    gap: spacing.xxs,
                  }}>
                  <AppText tone={mine ? 'onPrimarySoft' : 'textPrimary'}>{message.content}</AppText>
                  <AppText size="xs" tone="textMuted">
                    {mine ? t('feedback.you') : 'Bønnetid'} · {timeFormat.format(new Date(message.createdAt))}
                  </AppText>
                </View>
              );
            })}
          </Card>
        )}

        <Card rounded="xl" style={{ gap: spacing.md }}>
          {reporting && (
            <AppText size="sm" tone="textSecondary">
              {t('feedback.mosqueOwnsTimes')}
            </AppText>
          )}
          {!hasTicket && !reporting && (
            <SegmentedControl value={kind as (typeof KINDS)[number]['value']} options={KINDS} onChange={setKind} />
          )}
          <TextField
            multiline
            value={text}
            onChangeText={(value) => {
              setText(value);
              if (!reporting) draft = value;
              if (status !== 'sending') setStatus('idle');
            }}
            placeholder={
              reporting
                ? t('feedback.whichTimeIsWrong')
                : hasTicket
                ? t('feedback.writeAReply')
                : t('feedback.whatWouldYouLike')
            }
            maxLength={2000}
          />
          {!hasTicket && (
            <TextField
              value={email}
              onChangeText={setEmail}
              placeholder={t('feedback.emailOptional')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
          <Button
            label={t('feedback.send')}
            fullWidth
            loading={status === 'sending'}
            disabled={text.trim().length === 0}
            onPress={submit}
          />
          {status === 'failed' && (
            <AppText size="sm" tone="danger">
              {t('feedback.couldNotSendCheck')}
            </AppText>
          )}
        </Card>
      </View>
    </Screen>
  );
}
