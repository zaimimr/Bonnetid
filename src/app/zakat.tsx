import { ZakatCalculator } from '@/components/zakat/ZakatCalculator';
import { FeatureGate } from '@/components/FeatureGate';

export default function ZakatRoute() {
  return (
    <FeatureGate flag="zakat">
      <ZakatCalculator />
    </FeatureGate>
  );
}
