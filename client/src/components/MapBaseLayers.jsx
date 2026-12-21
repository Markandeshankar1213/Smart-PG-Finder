import { Layers } from 'lucide-react';
import { TileLayer } from 'react-leaflet';

export function MapBaseTiles({ mode = 'street' }) {
  if (mode === 'satellite') {
    return (
      <>
        <TileLayer
          key="esri-satellite"
          attribution="Imagery &copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          maxZoom={19}
        />
        <TileLayer
          key="esri-labels"
          url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
          maxZoom={19}
        />
      </>
    );
  }

  return (
    <TileLayer
      key="osm-street"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      maxZoom={19}
    />
  );
}

export function MapLayerToggle({ mode, onChange }) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-3 top-3 z-[450] inline-flex items-center overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 p-0.5 text-[11px] font-semibold shadow-md backdrop-blur"
    >
      <button
        type="button"
        onClick={() => onChange('street')}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
          mode === 'street'
            ? 'bg-slate-900 text-white'
            : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        <Layers className="h-3 w-3" />
        Map
      </button>
      <button
        type="button"
        onClick={() => onChange('satellite')}
        className={`rounded-lg px-2.5 py-1 transition ${
          mode === 'satellite'
            ? 'bg-indigo-600 text-white'
            : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        Satellite
      </button>
    </div>
  );
}
