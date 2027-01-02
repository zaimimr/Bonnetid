import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { useFontScale } from '@/hooks/useFontScale';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { t } from '@/lib/i18n';

const CLOSE_BUTTON_SIZE = 44;

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  backdropCloses?: boolean;
};

export function Sheet({ visible, onClose, title, children, footer, backdropCloses = true }: SheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isStacked } = useFontScale();
  const heading = (
    <AppText size="xl" weight="bold" heading>
      {title}
    </AppText>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel={backdropCloses ? t('common.close') : undefined}
          accessible={backdropCloses}
          onPress={backdropCloses ? onClose : undefined}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.colors.overlay }}
        />
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingTop: spacing.lg,
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
            maxHeight: '85%',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.md }}>
            <View
              style={{
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: 0,
                minHeight: CLOSE_BUTTON_SIZE,
                justifyContent: 'center',
              }}>
              {!isStacked && heading}
            </View>
            <IconButton name="x" accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
            {isStacked && <View style={{ paddingTop: spacing.md, marginBottom: spacing.md }}>{heading}</View>}
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: spacing.md }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
