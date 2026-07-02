import type { Category } from '@/lib/types';

export interface CategoryMeta {
  id: Category;
  label: string;
  emoji: string;
  color: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'doctor', label: 'Doctor', emoji: '🩺', color: '#38BDF8' },
  { id: 'restaurant', label: 'Restaurant', emoji: '🍽️', color: '#FB923C' },
  { id: 'transit', label: 'Transit', emoji: '🚉', color: '#34D399' },
  { id: 'queue', label: 'Queue', emoji: '🧍', color: '#A78BFA' },
  { id: 'oncall', label: 'On hold', emoji: '📞', color: '#F472B6' },
  { id: 'delivery', label: 'Delivery', emoji: '📦', color: '#FBBF24' },
  { id: 'dmv', label: 'Government', emoji: '🏛️', color: '#60A5FA' },
  { id: 'other', label: 'Other', emoji: '⏳', color: '#94A3B8' },
];

const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  Category,
  CategoryMeta
>;

export function categoryMeta(id: Category | null | undefined): CategoryMeta {
  return (id && byId[id]) || byId.other;
}
