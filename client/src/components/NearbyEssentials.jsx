import { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  GraduationCap,
  HeartPulse,
  MapPin,
  RefreshCw,
  ShoppingBag,
  TrainFront,
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { api } from '../services/api.js';

const CATEGORY_META = {
  all: { label: 'All', color: '#4f46e5', pill: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  transit: {
    label: 'Transit',
    Icon: TrainFront,
    color: '#0284c7',
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  education: {
    label: 'Colleges',
    Icon: GraduationCap,
    color: '#d97706',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  healthcare: {
    label: 'Health',
    Icon: HeartPulse,
    color: '#e11d48',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  daily: {
    label: 'ATMs & Shops',
    Icon: ShoppingBag,
    color: '#059669',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

const propPin = L.divIcon({
  className: 'custom-price-marker',
  html: `<div style="width:22px;height:22px;border-radius:9999px;background:#4f46e5;border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.35);"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function createPoiIcon(color, active = false) {
  const size = active ? 18 : 14;
  return L.divIcon({
    className: 'custom-price-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function MapFocusHelper({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo([target.lat, target.lng], 16, { duration: 0.45 });
    }
  }, [map, target]);
  return null;
}

export default function NearbyEssentials({ propertyId, lat, lng, propertyTitle }) {
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [focusedPlace, setFocusedPlace] = useState(null);

  const loadNearby = useCallback(async () => {
    if (!propertyId) return;
    try {
      setLoading(true);
      const { data } = await api.get(`/properties/${propertyId}/nearby`);
      setPlaces(data.places || []);
      setSource(data.source || '');
    } catch {
      setPlaces([]);
      setSource('unavailable');
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    loadNearby();
  }, [loadNearby]);

  const filteredPlaces =
    activeCategory === 'all'
      ? places
      : places.filter((p) => p.category === activeCategory);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Location & Nearby Essentials (2 km)
          </h2>
          <p className="text-xs text-slate-500">
            Metro/bus stops, colleges, hospitals, ATMs, and supermarkets from OpenStreetMap
          </p>
        </div>
        {focusedPlace && (
          <button
            type="button"
            onClick={() => setFocusedPlace(null)}
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Reset map center
          </button>
        )}
      </div>

      <div className="h-64 overflow-hidden rounded-xl border border-slate-200">
        <MapContainer center={[lat, lng]} zoom={15} className="h-full w-full">
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapFocusHelper target={focusedPlace || { lat, lng }} />
          <Marker position={[lat, lng]} icon={propPin}>
            <Popup>
              <span className="text-xs font-bold">{propertyTitle}</span>
            </Popup>
          </Marker>
          {filteredPlaces.map((place) => {
            const meta = CATEGORY_META[place.category] || CATEGORY_META.all;
            const isActive = focusedPlace?.id === place.id;
            return (
              <Marker
                key={place.id}
                position={[place.lat, place.lng]}
                icon={createPoiIcon(meta.color, isActive)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-slate-900">{place.name}</p>
                    <p className="text-slate-600">
                      {place.typeLabel} • {place.distanceText}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Category Filter Tabs */}
      <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {Object.entries(CATEGORY_META).map(([key, meta]) => {
          const count =
            key === 'all'
              ? places.length
              : places.filter((p) => p.category === key).length;
          if (key !== 'all' && count === 0 && !loading) return null;
          const active = activeCategory === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategory(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{meta.label}</span>
              <span className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Nearby Places List */}
      <div className="mt-3">
        {loading ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredPlaces.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            <span>
              {source === 'unavailable'
                ? 'Nearby places map service is temporarily busy.'
                : 'No named essentials found in this category within 2 km.'}
            </span>
            {source === 'unavailable' && (
              <button
                type="button"
                onClick={loadNearby}
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filteredPlaces.map((place) => {
              const meta = CATEGORY_META[place.category] || CATEGORY_META.daily;
              const Icon = meta.Icon || MapPin;
              const isSelected = focusedPlace?.id === place.id;
              const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${place.lat},${place.lng}&travelmode=walking`;

              return (
                <div
                  key={place.id}
                  onClick={() => setFocusedPlace(place)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setFocusedPlace(place);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.pill}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {place.name}
                      </p>
                      <p className="text-[11px] text-slate-500">{place.typeLabel}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {place.distanceText}
                    </span>
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="Walking directions"
                      className="rounded-lg p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
