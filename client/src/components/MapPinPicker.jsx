import { useEffect, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { MapBaseTiles, MapLayerToggle } from './MapBaseLayers.jsx';

const markerIcon = L.divIcon({
  className: 'custom-pin-marker',
  html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
    <div style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(79,70,229,0.28);"></div>
    <div style="width:16px;height:16px;border-radius:9999px;background:#4f46e5;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);"></div>
  </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickPicker({ onChange }) {
  useMapEvents({
    click(e) {
      onChange(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
}

function MapViewSync({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 14), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function MapPinPicker({ latitude, longitude, onChange }) {
  const [mapMode, setMapMode] = useState('street');
  const lat = Number(latitude) || 12.9352;
  const lng = Number(longitude) || 77.6245;

  return (
    <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200">
      <MapLayerToggle mode={mapMode} onChange={setMapMode} />
      <MapContainer center={[lat, lng]} zoom={14} className="h-full w-full cursor-crosshair">
        <MapBaseTiles mode={mapMode} />
        <MapViewSync lat={lat} lng={lng} />
        <ClickPicker onChange={onChange} />
        <Marker
          position={[lat, lng]}
          icon={markerIcon}
          zIndexOffset={1000}
          draggable
          eventHandlers={{
            dragend(e) {
              const pos = e.target.getLatLng();
              onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
            },
          }}
        />
      </MapContainer>
    </div>
  );
}
