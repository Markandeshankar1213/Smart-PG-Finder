const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const nearbyCache = new Map();

export function clearNearbyCache() {
  nearbyCache.clear();
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDistance(meters) {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function classifyElement(tags = {}) {
  if (
    tags.station === 'subway' ||
    tags.railway === 'station' ||
    tags.railway === 'subway_entrance'
  ) {
    return { category: 'transit', label: 'Metro / Station' };
  }
  if (tags.amenity === 'bus_station' || tags.highway === 'bus_stop') {
    return { category: 'transit', label: 'Bus Stop' };
  }
  if (tags.amenity === 'university' || tags.amenity === 'college') {
    return { category: 'education', label: 'College / University' };
  }
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') {
    return { category: 'healthcare', label: 'Hospital / Clinic' };
  }
  if (tags.amenity === 'pharmacy') {
    return { category: 'healthcare', label: 'Pharmacy' };
  }
  if (tags.amenity === 'atm' || tags.amenity === 'bank') {
    return { category: 'daily', label: tags.amenity === 'atm' ? 'ATM' : 'Bank' };
  }
  if (tags.shop === 'supermarket') {
    return { category: 'daily', label: 'Supermarket' };
  }
  return null;
}

function buildOverpassQuery(lat, lng, radiusMeters = 2000) {
  return `[out:json][timeout:8];
(
  node["railway"~"station|subway_entrance"]["name"](around:${radiusMeters},${lat},${lng});
  node["amenity"~"bus_station|university|college|hospital|clinic|pharmacy|atm|bank"]["name"](around:${radiusMeters},${lat},${lng});
  node["highway"="bus_stop"]["name"](around:${radiusMeters},${lat},${lng});
  node["shop"="supermarket"]["name"](around:${radiusMeters},${lat},${lng});
  way["amenity"~"university|college|hospital|bus_station"]["name"](around:${radiusMeters},${lat},${lng});
  way["shop"="supermarket"]["name"](around:${radiusMeters},${lat},${lng});
);
out center 80;`;
}

async function queryOverpass(query) {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(7500),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.elements)) {
        return data.elements;
      }
    } catch {
      // try fallback mirror
    }
  }
  return null;
}

export async function fetchNearbyEssentials({ propertyId, lat, lng, radiusMeters = 2000 }) {
  const cacheKey = `${propertyId}:${lat.toFixed(4)}:${lng.toFixed(4)}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.payload, cached: true };
  }

  const elements = await queryOverpass(buildOverpassQuery(lat, lng, radiusMeters));
  if (!elements) {
    return { places: [], radiusMeters, source: 'unavailable', cached: false };
  }

  const seen = new Set();
  const candidates = [];

  for (const el of elements) {
    const name = el.tags?.name?.trim();
    if (!name) continue;
    const classified = classifyElement(el.tags);
    if (!classified) continue;

    const elLat = el.lat ?? el.center?.lat;
    const elLng = el.lon ?? el.center?.lon;
    if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

    const dedupeKey = `${classified.category}:${name.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const distanceMeters = haversineMeters(lat, lng, elLat, elLng);
    candidates.push({
      id: `${el.type}-${el.id}`,
      name,
      category: classified.category,
      typeLabel: classified.label,
      lat: elLat,
      lng: elLng,
      distanceMeters,
      distanceText: formatDistance(distanceMeters),
    });
  }

  candidates.sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Keep up to 4 closest per category so one category doesn't crowd out the others
  const counts = {};
  const places = [];
  for (const item of candidates) {
    counts[item.category] = (counts[item.category] || 0) + 1;
    if (counts[item.category] <= 4) {
      places.push(item);
    }
  }

  const payload = { places, radiusMeters, source: 'openstreetmap' };
  if (nearbyCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = nearbyCache.keys().next().value;
    nearbyCache.delete(firstKey);
  }
  nearbyCache.set(cacheKey, {
    payload,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return { ...payload, cached: false };
}
