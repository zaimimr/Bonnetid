import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/icons';
import { AppText, Badge, Card, mirrored } from '@/components/ui';
import { useSupportThread } from '@/hooks/useSupportThread';
import { t } from '@/lib/i18n';
import { track } from '@/lib/telemetry';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export function SupportReplyCard({ source }: { source: 'home' | 'more' }) {
  const theme = useTheme();
  const router = useRouter();
  const { messages, unread } = useSupportThread();
  const reply = messages.findLast((message) => message.authorType === 'team');

  if (unread === 0 || !reply) return null;

  return (
    <Card
      rounded="xl"
      onPress={() => {
        track('support_reply_card_tapped', { source });
        router.push('/feedback');
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name="chat-circle-dots" size={24} weight="fill" color={theme.colors.primary} />
        <View style={{ flex: 1 }}>
          <AppText weight="semibold">{t('feedback.newReply')}</AppText>
          <AppText size="sm" tone="textSecondary" numberOfLines={2}>
            {reply.content}
          </AppText>
        </View>
        <Badge label={String(unread)} style={{ alignSelf: 'center' }} />
        <Icon name="caret-right" size={18} color={theme.colors.textMuted} style={mirrored} />
      </View>
    </Card>
  );
}
