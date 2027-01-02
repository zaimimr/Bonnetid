import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  fetchDeathNotices,
  fetchFuneralAgencies,
  fetchHalalPlaces,
  fetchHalalProducts,
  fetchHijriYear,
  fetchLocations,
  fetchMosque,
  fetchMosqueGuide,
  fetchMosqueJamatPeriods,
  fetchMosqueKhutbahs,
  fetchMosques,
  fetchPrayerTimes,
} from './endpoints';
import {
  fetchScannedProduct,
  isValidBarcode,
  ProductNotFoundError,
  RateLimitedError,
} from './openFoodFacts';
import { halalStaleTime, loadHalal, type HalalCache } from '@/lib/halal';
import { approxGregorianStart, parseHijriDate, type HijriMonthCursor } from '@/lib/hijri';
import { findJamatPeriod } from '@/lib/prayerSchedule';
import { osloDateKey } from '@/lib/time';
import type { HalalPlace, HalalProduct, HijriDay, Mosque, MosqueJamat } from './types';

const MOSQUE_CACHE_VERSION = 'jamat-updated-v1';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function hijriYearOptions(year: number) {
  return {
    queryKey: ['hijri-year', year] as const,
    queryFn: () => fetchHijriYear(year),
    staleTime: 14 * DAY,
    gcTime: 60 * DAY,
  };
}

function prayerTimesOptions(queryClient: QueryClient, locationIso: string, year: number, month: number) {
  return {
    queryKey: ['prayertimes', locationIso, year, month] as const,
    queryFn: async () => {
      const hijri = await queryClient.ensureQueryData(hijriYearOptions(year));
      return fetchPrayerTimes(locationIso, year, month, hijri);
    },
    gcTime: 60 * DAY,
  };
}

export function useLocations() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: fetchLocations,
    staleTime: 30 * DAY,
    gcTime: 60 * DAY,
  });
}

export function usePrayerTimes(
  locationIso: string,
  year: number,
  month: number,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient();
  return useQuery({
    ...prayerTimesOptions(queryClient, locationIso, year, month),
    staleTime: (query) => (query.state.data?.length ? 3 * DAY : HOUR),
    enabled: options?.enabled ?? true,
  });
}

export function usePrayerTimesLoader() {
  const queryClient = useQueryClient();
  return useCallback(
    (locationIso: string, year: number, month: number) =>
      queryClient.ensureQueryData(prayerTimesOptions(queryClient, locationIso, year, month)),
    [queryClient],
  );
}

function setCachedMosque(
  queryClient: QueryClient,
  orgNr: string,
  update: (mosque: Mosque) => Mosque,
  skipDetail = false,
) {
  const listKey = ['mosques', MOSQUE_CACHE_VERSION];
  queryClient.setQueryData<Mosque[]>(
    listKey,
    (list) => list?.map((item) => (item.org_nr === orgNr ? update(item) : item)),
    { updatedAt: queryClient.getQueryState(listKey)?.dataUpdatedAt },
  );
  if (skipDetail) return;
  const detailKey = ['mosque', orgNr, MOSQUE_CACHE_VERSION];
  queryClient.setQueryData<Mosque>(detailKey, (mosque) => mosque && update(mosque), {
    updatedAt: queryClient.getQueryState(detailKey)?.dataUpdatedAt,
  });
}

export function useMosques(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['mosques', MOSQUE_CACHE_VERSION],
    queryFn: async () => {
      const mosques = await fetchMosques();
      const today = osloDateKey();
      for (const mosque of mosques) {
        const detailKey = ['mosque', mosque.org_nr, MOSQUE_CACHE_VERSION];
        if (queryClient.getQueryData(detailKey)) queryClient.setQueryData(detailKey, mosque);
        const periodsKey = ['mosque-jamat-periods', mosque.org_nr];
        const periods = queryClient.getQueryData<MosqueJamat[]>(periodsKey);
        const cached = periods ? findJamatPeriod(periods, today) : null;
        if (
          periods &&
          (cached?.start_date !== mosque.jamat?.start_date || cached?.updated_at !== mosque.jamat?.updated_at)
        ) {
          void queryClient.invalidateQueries({ queryKey: periodsKey });
        }
      }
      return mosques;
    },
    staleTime: 3 * DAY,
    gcTime: 30 * DAY,
    enabled: options?.enabled ?? true,
  });
}

export function useMosque(orgNr: string, options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['mosque', orgNr, MOSQUE_CACHE_VERSION],
    queryFn: async () => {
      const mosque = await fetchMosque(orgNr);
      setCachedMosque(queryClient, orgNr, () => mosque, true);
      return mosque;
    },
    staleTime: 3 * DAY,
    gcTime: 30 * DAY,
    enabled: options?.enabled ?? true,
  });
}

export function useMosqueJamatPeriods(orgNr: string, options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['mosque-jamat-periods', orgNr],
    queryFn: async () => {
      const periods = await fetchMosqueJamatPeriods(orgNr);
      const jamat = findJamatPeriod(periods, osloDateKey());
      setCachedMosque(queryClient, orgNr, (mosque) => ({ ...mosque, jamat }));
      return periods;
    },
    staleTime: 3 * DAY,
    gcTime: 30 * DAY,
    enabled: options?.enabled ?? true,
  });
}

export function useMosqueGuide(orgNr: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['mosque-guide', orgNr],
    queryFn: () => fetchMosqueGuide(orgNr),
    staleTime: 30 * DAY,
    gcTime: 60 * DAY,
    retry: false,
    retryOnMount: false,
    meta: { silent: true },
    enabled: options?.enabled ?? true,
  });
}

export function useMosqueKhutbahs(orgNr: string, options: { enabled: boolean }) {
  return useQuery({
    queryKey: ['mosque-khutbah', orgNr],
    queryFn: () => fetchMosqueKhutbahs(orgNr),
    staleTime: 3 * DAY,
    gcTime: 30 * DAY,
    retry: false,
    retryOnMount: false,
    enabled: options.enabled,
  });
}

export function useHalalPlaces(options: { enabled: boolean }) {
  return useQuery({
    queryKey: ['halal-places'],
    queryFn: ({ client, queryKey }) =>
      loadHalal(fetchHalalPlaces, client.getQueryData<HalalCache<HalalPlace>>(queryKey), Date.now()),
    staleTime: (query) => halalStaleTime(query.state.data, query.state.dataUpdatedAt),
    gcTime: 30 * DAY,
    retry: false,
    refetchOnReconnect: false,
    enabled: options.enabled,
  });
}

export function useHalalProducts(options: { enabled: boolean }) {
  return useQuery({
    queryKey: ['halal-products'],
    queryFn: ({ client, queryKey }) =>
      loadHalal(fetchHalalProducts, client.getQueryData<HalalCache<HalalProduct>>(queryKey), Date.now()),
    staleTime: (query) => halalStaleTime(query.state.data, query.state.dataUpdatedAt),
    gcTime: 30 * DAY,
    retry: false,
    refetchOnReconnect: false,
    enabled: options.enabled,
  });
}

export function useHijriMonth(year: number, month: number) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const select = useCallback(
    (days: HijriDay[]) => days.filter((day) => day.gregorian_date.startsWith(prefix)),
    [prefix],
  );
  return useQuery({ ...hijriYearOptions(year), select });
}

export function useSpecialDates(year: number) {
  const select = useCallback(
    (days: HijriDay[]) => days.filter((day) => day.special_date_name != null),
    [],
  );
  return useQuery({ ...hijriYearOptions(year), select });
}

export function useHijriMonthDays(
  { year, month }: HijriMonthCursor,
  options?: { enabled?: boolean },
) {
  const enabled = options?.enabled ?? true;
  const start = approxGregorianStart({ year, month }).getTime();
  const firstYear = new Date(start - 20 * DAY).getUTCFullYear();
  const lastYear = new Date(start + 50 * DAY).getUTCFullYear();
  const spansYears = lastYear !== firstYear;
  const first = useQuery({ ...hijriYearOptions(firstYear), enabled });
  const last = useQuery({ ...hijriYearOptions(lastYear), enabled: enabled && spansYears });

  const data = useMemo(() => {
    if (!first.data || (spansYears && !last.data)) return undefined;
    const rows = spansYears ? [...first.data, ...(last.data ?? [])] : first.data;
    return rows
      .filter((day) => {
        const hijri = parseHijriDate(day.hijri_date);
        return hijri?.year === year && hijri.month === month;
      })
      .sort((a, b) => a.gregorian_date.localeCompare(b.gregorian_date));
  }, [first.data, last.data, spansYears, year, month]);

  const refetchFirst = first.refetch;
  const refetchLast = last.refetch;
  const refetch = useCallback(() => {
    refetchFirst();
    if (spansYears) refetchLast();
  }, [refetchFirst, refetchLast, spansYears]);

  return {
    data,
    isLoading: first.isLoading || (spansYears && last.isLoading),
    isError: first.isLoadingError || (spansYears && last.isLoadingError),
    refetch,
  };
}

export function useScannedProduct(barcode: string) {
  return useQuery({
    queryKey: ['off-product', barcode],
    queryFn: () => fetchScannedProduct(barcode),
    enabled: isValidBarcode(barcode),
    staleTime: 7 * DAY,
    gcTime: 30 * DAY,
    retry: (failureCount, error) =>
      failureCount < 1 && !(error instanceof ProductNotFoundError || error instanceof RateLimitedError),
  });
}

const DEATH_NOTICES_KEY = ['death-notices'] as const;

export function useDeathNotices(options: { enabled: boolean }) {
  return useQuery({
    queryKey: DEATH_NOTICES_KEY,
    queryFn: fetchDeathNotices,
    meta: { quietErrors: true },
    staleTime: HOUR,
    gcTime: DAY,
    retry: false,
    enabled: options.enabled,
  });
}

export function useFuneralAgencies(options: { enabled: boolean }) {
  return useQuery({
    queryKey: ['funeral-agencies'],
    queryFn: fetchFuneralAgencies,
    meta: { quietErrors: true },
    staleTime: DAY,
    gcTime: 30 * DAY,
    retry: false,
    enabled: options.enabled,
  });
}
