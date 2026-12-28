import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export function IrnSourceLine({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();

  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
        style,
      ]}>
      <Image
        source={
          theme.scheme === 'dark'
            ? require('../../../assets/images/irn-logo-dark.png')
            : require('../../../assets/images/irn-logo.png')
        }
        style={{ width: 20, height: 22 }}
        contentFit="contain"
        accessible={false}
      />
      <AppText size="sm" tone="textSecondary" style={{ flexShrink: 1 }}>
        {t('prayer.officialFromIrn')}
      </AppText>
    </View>
  );
}
