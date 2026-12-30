import { useLocalSearchParams } from 'expo-router';
import { MosqueList } from '@/components/mosque/MosqueList';

export default function MosquesScreen() {
  const { jumuah, jamaat } = useLocalSearchParams<{ jumuah?: string; jamaat?: string }>();
  return (
    <MosqueList
      mode="browse"
      initialJumuahOnly={jumuah === '1'}
      initialJamaatOnly={jamaat === '1'}
    />
  );
}
