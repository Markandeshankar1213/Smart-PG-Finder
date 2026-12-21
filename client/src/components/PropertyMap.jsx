import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';
import { MapBaseTiles, MapLayerToggle } from './MapBaseLayers.jsx';

function createPriceIcon(rentMonthly, isHighlighted) {
  const shortRent =
    rentMonthly >= 1000
      ? `₹${(rentMonthly / 1000).toFixed(rentMonthly % 1000 === 0 ? 0 : 1)}k`
      : `₹${rentMonthly}`;

  return L.divIcon({
    className: 'custom-price-marker',
    html: `<div style="
      display:inline-flex;
      align-items:center;
      justify-content:center;
      padding:4px 9px;
      border-radius:9999px;
      font-size:12px;
      font-weight:700;
      white-space:nowrap;
      box-shadow:0 4px 12px rgba(15,23,42,0.22);
      border:2px solid ${isHighlighted ? '#4f46e5' : '#ffffff'};
      background:${isHighlighted ? '#4f46e5' : '#0f172a'};
      color:#ffffff;
      transform:${isHighlighted ? 'scale(1.12)' : 'scale(1)'};
      transition:transform 150ms ease;
    ">${shortRent}</div>`,
    iconSize: [60, 28],
    iconAnchor: [30, 14],
  });
}

const pinIcon = L.divIcon({
  className: 'custom-price-marker',
  html: `<div style="
    width:18px;height:18px;border-radius:9999px;
    background:#e11d48;border:3px solid #fff;
    box-shadow:0 2px 8px rgba(0,0,0,0.35);
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function MapViewportController({ center, properties, landmarkPin }) {
  const map = useMap();

  useEffect(() => {
    if (landmarkPin) {
      map.flyTo([landmarkPin.lat, landmarkPin.lng], 13, { duration: 0.7 });
      return;
    }
    if (properties.length > 0) {
      const bounds = L.latLngBounds(
        properties.map((p) => [p.location.coordinates[1], p.location.coordinates[0]])
      );
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
    } else if (center) {
      map.flyTo(center, 12, { duration: 0.6 });
    }
  }, [landmarkPin, properties, center, map]);

  return null;
}

function MapClickHandler({ pinDropMode, onMapPinDrop }) {
  useMapEvents({
    click(e) {
      if (pinDropMode && onMapPinDrop) {
        onMapPinDrop({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
          name: `Pinned Location (${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)})`,
        });
      }
    },
  });
  return null;
}

export default function PropertyMap({
  properties,
  highlightedId,
  onSelectProperty,
  landmarkPin,
  radiusKm,
  pinDropMode,
  onMapPinDrop,
}) {
  const [mapMode, setMapMode] = useState('street');
  const defaultCenter = [12.9352, 77.6245];

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
      <MapLayerToggle mode={mapMode} onChange={setMapMode} />
      {pinDropMode && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-[400] -translate-x-1/2 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          Click anywhere on the map to set your search landmark pin
        </div>
      )}

      <MapContainer
        center={defaultCenter}
        zoom={12}
        className={`h-full w-full ${pinDropMode ? 'cursor-crosshair' : ''}`}
      >
        <MapBaseTiles mode={mapMode} />

        <MapViewportController
          center={defaultCenter}
          properties={properties}
          landmarkPin={landmarkPin}
        />
        <MapClickHandler pinDropMode={pinDropMode} onMapPinDrop={onMapPinDrop} />

        {landmarkPin && (
          <>
            <Marker position={[landmarkPin.lat, landmarkPin.lng]} icon={pinIcon}>
              <Popup>
                <div className="text-xs font-semibold text-slate-900">
                  {landmarkPin.name || 'Selected Landmark'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Showing verified listings within {radiusKm} km
                </div>
              </Popup>
            </Marker>
            <Circle
              center={[landmarkPin.lat, landmarkPin.lng]}
              radius={(radiusKm || 5) * 1000}
              pathOptions={{
                color: '#4f46e5',
                fillColor: '#6366f1',
                fillOpacity: 0.12,
                weight: 2,
              }}
            />
          </>
        )}

        {properties.map((prop) => {
          const [lng, lat] = prop.location.coordinates;
          const isHighlighted = prop._id === highlightedId;
          return (
            <Marker
              key={prop._id}
              position={[lat, lng]}
              icon={createPriceIcon(prop.rentMonthly, isHighlighted)}
              eventHandlers={{
                click: () => onSelectProperty?.(prop._id),
              }}
            >
              <Popup minWidth={210}>
                <div className="w-52 space-y-2">
                  <img
                    src={resolveImageUrl(prop.images?.[0]?.url)}
                    alt={prop.title}
                    onError={handleImageError}
                    className="h-24 w-full rounded-lg object-cover"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-900 line-clamp-1">
                      {prop.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {prop.type} • {prop.genderAllowed} • {prop.availableBeds} beds left
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-indigo-600">
                      {formatCurrency(prop.rentMonthly)}/mo
                    </span>
                    <Link
                      to={`/properties/${prop._id}`}
                      className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
