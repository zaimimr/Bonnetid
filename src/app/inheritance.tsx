import { InheritanceCalculator } from '@/components/inheritance/InheritanceCalculator';
import { FeatureGate } from '@/components/FeatureGate';

export default function InheritanceRoute() {
  return (
    <FeatureGate flag="inheritance">
      <InheritanceCalculator />
    </FeatureGate>
  );
}
