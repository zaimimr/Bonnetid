import { Redirect } from 'expo-router';

export default function ScannerRoute() {
  return <Redirect href={{ pathname: '/halal', params: { segment: 'scanner' } }} />;
}
