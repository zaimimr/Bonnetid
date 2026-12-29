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

export type HijriDay = {
  gregorian_date: string;
  hijri_month_text: string;
  hijri_date: string;
  special_date_name: string | null;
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
