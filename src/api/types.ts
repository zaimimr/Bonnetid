export type ApiLocation = {
  iso: string;
  name: string;
  lat: number;
  lon: number;
  fylke: string;
  kommune: string;
  info: string | null;
  asr_method: 'IRN' | 'SHADOW_1X' | 'SHADOW_2X' | 'WUSTA' | null;
};

export type PrayerDay = {
  location: string;
  date: string;
  kommune: string | null;
  hijri_date: string;
  fajr: string | null;
  fajr_endtime: string | null;
  shuruq_sunrise: string | null;
  istiwa_noon: string | null;
  duhr: string | null;
  asr: string | null;
  shadow_1x: string | null;
  shadow_2x: string | null;
  wusta_noon_sunset: string | null;
  asr_endtime: string | null;
  ghrub_sunset: string | null;
  maghrib: string | null;
  isha: string | null;
  muntasafallayl_midnight: string | null;
};

export type MosqueJummah = {
  id: number;
  mosque: string | null;
  jummah: string;
  updated_at?: string | null;
};

export type MosqueJamat = {
  pk?: number;
  mosque: string | null;
  start_date: string | null;
  end_date: string | null;
  fajr: string | null;
  duhr: string | null;
  asr: string | null;
  maghrib: string | null;
  isha: string | null;
  fajr_offset: number | null;
  duhr_offset: number | null;
  asr_offset: number | null;
  maghrib_offset: number | null;
  isha_offset: number | null;
  updated_at?: string | null;
  jummah?: MosqueJummah[];
};

export type MosquePost = {
  code: string;
  city: string;
};

export type Mosque = {
  org_nr: string;
  name: string;
  info: string | null;
  map_only: boolean;
  address: string | null;
  post: MosquePost | null;
  location_iso: string | null;
  lat: number | null;
  lon: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  homepage: string | null;
  logo: string | null;
  announcement: string | null;
  vipps_number: string | null;
  vipps_url?: string | null;
  asr_method: 'IRN' | 'SHADOW_1X' | 'SHADOW_2X' | 'WUSTA' | 'NONE';
  show_eid: boolean;
  eid_prayers: string[];
  jamat: MosqueJamat | null;
  jummah: MosqueJummah[];
};

export type KhutbahRef = {
  type: 'quran' | 'hadith' | 'other';
  ref: string | null;
  text: string | null;
};

export type Khutbah = {
  id: string;
  date: string;
  title: string;
  summary: string | null;
  points: string[];
  refs: KhutbahRef[];
  speaker: string | null;
  language: string;
};

export type HijriDay = {
  gregorian_date: string;
  hijri_month_text: string;
  hijri_date: string;
  special_date_name: string | null;
};

export type MosqueGuideKind =
  | 'entrance'
  | 'entrance_women'
  | 'wudu'
  | 'wudu_women'
  | 'prayer_hall'
  | 'prayer_hall_women'
  | 'parking'
  | 'accessibility'
  | 'other';

export type MosqueGuidePhoto = {
  id: string;
  kind: MosqueGuideKind;
  image_url: string;
  aspect: number;
  caption: string | null;
};

export type HalalPlaceKind = 'restaurant' | 'butcher' | 'shop' | 'bakery' | 'producer';

export type HalalPlace = {
  id: string;
  name: string;
  kind: HalalPlaceKind | null;
  address: string | null;
  post_no: string | null;
  lat: number | null;
  lon: number | null;
  scope: string | null;
  certified_from: string | null;
  certified_to: string | null;
};

export type HalalProduct = {
  id: string;
  ean: string | null;
  name: string;
  brand: string | null;
  certified_from: string | null;
  certified_to: string | null;
};

export type DeathNotice = {
  id: number;
  mosque_id: string | null;
  location_iso: string | null;
  city: string | null;
  name: string;
  birth_year: number | null;
  death_year: number | null;
  age: number | null;
  janazah_at: string | null;
  janazah_place: string | null;
  burial_place: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  message: string | null;
  source: string | null;
  expires_at: string;
};

export type FuneralAgency = {
  id: number;
  name: string;
  city: string | null;
  phone: string | null;
  website: string | null;
};
