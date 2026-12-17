import * as Location from 'expo-location';

export interface FoundLocation {
  lat: number;
  lng: number;
  /** Best-effort street address from the phone's geocoder; may be missing. */
  addressGuess?: string;
}

const TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('errors.location_unavailable')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Asks for permission (if needed) and returns the phone's position.
 * Fast path: a recent cached fix. Otherwise a fresh fix (slow indoors), and if that
 * times out, whatever the phone last knew is still better than an error.
 */
export async function getCurrentLocation(): Promise<FoundLocation> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('errors.location_denied');
  const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!servicesOn) throw new Error('errors.location_off');

  let position: Location.LocationObject | null = await Location.getLastKnownPositionAsync({
    maxAge: 5 * 60_000,
    requiredAccuracy: 300,
  }).catch(() => null);
  if (!position) {
    try {
      position = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        TIMEOUT_MS,
      );
    } catch {
      position = await Location.getLastKnownPositionAsync().catch(() => null);
    }
  }
  if (!position) throw new Error('errors.location_unavailable');

  const { latitude: lat, longitude: lng } = position.coords;
  let addressGuess: string | undefined;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (place) {
      addressGuess =
        [place.street, place.streetNumber].filter(Boolean).join(', ') || place.name || undefined;
    }
  } catch {
    // Geocoding is a nice-to-have; the user can type the address.
  }
  return { lat, lng, addressGuess };
}
