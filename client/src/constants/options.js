export const CITIES = ['Bengaluru', 'Delhi', 'Pune', 'Hyderabad', 'Mumbai', 'Noida'];

export const PROPERTY_TYPES = ['PG', '1BHK', '2BHK', 'Shared Flat'];

export const GENDER_CATEGORIES = ['Boys', 'Girls', 'Co-ed'];

export const AMENITIES = [
  'Wi-Fi',
  'AC',
  'Meals',
  'Power Backup',
  'Laundry',
  'Parking',
  'CCTV',
  'Furnished',
  'Gym',
  'Housekeeping',
];

export const LIFESTYLE_TAGS = [
  { value: 'non-smoker', label: 'Non-Smoker' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'early-riser', label: 'Early Riser' },
  { value: 'night-owl', label: 'Night Owl' },
  { value: 'quiet-study', label: 'Quiet Study' },
  { value: 'pet-friendly', label: 'Pet Friendly' },
  { value: 'fitness-focused', label: 'Fitness Focused' },
];

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export const FALLBACK_ROOM_IMAGE = '/room-placeholder.svg';

export function resolveImageUrl(url) {
  if (!url) {
    return FALLBACK_ROOM_IMAGE;
  }
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const apiBase = import.meta.env.VITE_API_URL || '';
  if (apiBase.startsWith('http')) {
    const origin = new URL(apiBase).origin;
    return `${origin}${url}`;
  }
  return url;
}

export function handleImageError(e) {
  if (e.currentTarget.dataset.fallbackApplied) return;
  e.currentTarget.dataset.fallbackApplied = 'true';
  e.currentTarget.src = FALLBACK_ROOM_IMAGE;
}
