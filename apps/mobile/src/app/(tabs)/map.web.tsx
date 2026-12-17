import { NearbyKitchenList } from '../../features/feed/NearbyKitchenList';

/**
 * Web stand-in for the Map tab. The web build only exists to preview screens on a
 * PC during development, and react-native-maps has no web version, so this lists
 * the same kitchens the phone map shows as pins.
 */
export default function MapScreenWeb() {
  return <NearbyKitchenList />;
}
