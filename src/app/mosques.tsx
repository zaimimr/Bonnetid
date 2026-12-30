import { useLocalSearchParams } from 'expo-router';
import { MosqueList } from '@/components/mosque/MosqueList';

export default function MosquesScreen() {
  const { jumuah, jamaat, nearby } = useLocalSearchParams<{
    jumuah?: string;
    jamaat?: string;
    nearby?: string;
  }>();
  return (
    <MosqueList
      mode="browse"
      initialJumuahOnly={jumuah === '1'}
      initialJamaatOnly={jamaat === '1'}
      initialNearbyOnly={nearby === '1'}
    />
  );
}
