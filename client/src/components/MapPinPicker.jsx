import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';

const markerIcon = L.divIcon({
  className: 'custom-price-marker',
  html: `<div style="
    width:22px;height:22px;border-radius:9999px;
    background:#4f46e5;border:3px solid #fff;
    box-shadow:0 3px 10px rgba(0,0,0,0.35);
  "></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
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

export default function MapPinPicker({ latitude, longitude, onChange }) {
  const lat = Number(latitude) || 12.9352;
  const lng = Number(longitude) || 77.6245;

  return (
    <div className="h-72 w-full overflow-hidden rounded-xl border border-slate-200">
      <MapContainer center={[lat, lng]} zoom={13} className="h-full w-full cursor-crosshair">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickPicker onChange={onChange} />
        <Marker position={[lat, lng]} icon={markerIcon} />
      </MapContainer>
    </div>
  );
}
