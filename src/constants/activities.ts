import type { UnitSystem } from '@/lib/types';

export interface Activity {
  id: string;
  label: string; // plural noun phrase, e.g. "sitcom episodes"
  singular: string; // singular, e.g. "sitcom episode"
  unitMs: number; // duration of ONE unit, in ms
  kind: 'count' | 'rate';
  emoji: string;
  unit?: UnitSystem; // set only on distance activities (filtered by Settings)
}

const M = 60_000;

/** The activity library. Pure data — insights are computed from `unitMs`. */
export const ACTIVITIES: Activity[] = [
  { id: 'tiktok', label: 'short videos', singular: 'short video', unitMs: 1 * M, kind: 'count', emoji: '📱' },
  { id: 'song', label: 'songs', singular: 'song', unitMs: 3.5 * M, kind: 'count', emoji: '🎵' },
  { id: 'coffee', label: 'coffees brewed', singular: 'coffee', unitMs: 4 * M, kind: 'count', emoji: '☕' },
  { id: 'power_nap', label: 'power naps', singular: 'power nap', unitMs: 20 * M, kind: 'count', emoji: '😴' },
  { id: 'sitcom', label: 'sitcom episodes', singular: 'sitcom episode', unitMs: 22 * M, kind: 'count', emoji: '📺' },
  { id: 'podcast', label: 'podcast episodes', singular: 'podcast episode', unitMs: 35 * M, kind: 'count', emoji: '🎙️' },
  { id: 'album', label: 'album listens', singular: 'album', unitMs: 42 * M, kind: 'count', emoji: '💿' },
  { id: 'tv_drama', label: 'drama episodes', singular: 'drama episode', unitMs: 45 * M, kind: 'count', emoji: '🎭' },
  { id: 'movie', label: 'movies', singular: 'movie', unitMs: 120 * M, kind: 'count', emoji: '🎬' },
  { id: 'read_pages', label: 'book pages', singular: 'book page', unitMs: 2 * M, kind: 'rate', emoji: '📖' },
  { id: 'walk_km', label: 'km walked', singular: 'km walked', unitMs: 12 * M, kind: 'rate', emoji: '🚶', unit: 'metric' },
  { id: 'walk_mi', label: 'miles walked', singular: 'mile walked', unitMs: 19 * M, kind: 'rate', emoji: '🚶', unit: 'imperial' },
];
