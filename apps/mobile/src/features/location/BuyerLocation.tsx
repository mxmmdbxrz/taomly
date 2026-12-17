import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Where the buyer wants food: GPS, a saved address, or the launch city's centre (Samarkand).
 * Remembered on this phone. We never ask for location on app start; the buyer
 * chooses on the location screen (better for trust and for store review).
 */
export interface BuyerLocation {
  lat: number;
  lng: number;
  kind: 'gps' | 'address' | 'city';
  /** Address label/line for kind 'address'; null otherwise (the UI translates). */
  label: string | null;
}

/** Samarkand, Registan square: the default until the buyer picks something else. */
export const CITY_CENTRE: BuyerLocation = { lat: 39.6547, lng: 66.9758, kind: 'city', label: null };

const STORAGE_KEY = 'buyer.location';

interface Ctx {
  location: BuyerLocation;
  setLocation: (loc: BuyerLocation) => void;
}

const LocationContext = createContext<Ctx | null>(null);

/** Reads what an older or newer app version saved. "City centre" always means today's launch city. */
function fromStorage(v: unknown): BuyerLocation | null {
  const l = v as { kind?: string; lat?: unknown; lng?: unknown; label?: unknown } | null;
  if (!l || typeof l !== 'object') return null;
  if (l.kind === 'city' || l.kind === 'tashkent') return CITY_CENTRE; // 'tashkent' = saved before the move to Samarkand
  if ((l.kind === 'gps' || l.kind === 'address') && typeof l.lat === 'number' && typeof l.lng === 'number') {
    return { lat: l.lat, lng: l.lng, kind: l.kind, label: typeof l.label === 'string' ? l.label : null };
  }
  return null;
}

export function BuyerLocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocationState] = useState<BuyerLocation>(CITY_CENTRE);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = fromStorage(raw ? JSON.parse(raw) : null);
        if (saved) setLocationState(saved);
      })
      .catch(() => {
        // Unreadable storage: the city centre is a fine default.
      });
  }, []);

  const setLocation = useCallback((loc: BuyerLocation) => {
    setLocationState(loc);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(loc)).catch(() => {});
  }, []);

  const value = useMemo(() => ({ location, setLocation }), [location, setLocation]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useBuyerLocation(): Ctx {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useBuyerLocation must be used inside <BuyerLocationProvider>');
  return ctx;
}
