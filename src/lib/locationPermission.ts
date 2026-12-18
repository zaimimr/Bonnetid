import * as Location from 'expo-location';

let pending: Promise<Location.LocationPermissionResponse> | null = null;

export function requestLocationPermission(): Promise<Location.LocationPermissionResponse> {
  pending ??= Location.requestForegroundPermissionsAsync().finally(() => {
    pending = null;
  });
  return pending;
}
