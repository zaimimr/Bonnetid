import { Stack, useLocalSearchParams } from 'expo-router';
import { MosqueList } from '@/components/mosque/MosqueList';
import { t } from '@/lib/i18n';

export default function MosquePickerScreen() {
  const { target } = useLocalSearchParams<{ target?: string }>();
  if (target !== 'jumuah') return <MosqueList mode="pick" />;
  return (
    <>
      <Stack.Screen options={{ title: t('navigation.chooseJumuahMosque') }} />
      <MosqueList mode="pick" target="jumuah" />
    </>
  );
}
