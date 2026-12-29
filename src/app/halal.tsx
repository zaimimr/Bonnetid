import { FeatureGate } from '@/components/FeatureGate';
import { HalalList } from '@/components/halal/HalalList';

export default function HalalScreen() {
  return (
    <FeatureGate flag="halal-places">
      <HalalList />
    </FeatureGate>
  );
}
