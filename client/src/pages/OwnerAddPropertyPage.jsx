import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  ImagePlus,
  MapPin,
  Search,
} from 'lucide-react';
import { api, geocodeLandmark } from '../services/api.js';
import {
  AMENITIES,
  CITIES,
  GENDER_CATEGORIES,
  LIFESTYLE_TAGS,
  PROPERTY_TYPES,
} from '../constants/options.js';
import MapPinPicker from '../components/MapPinPicker.jsx';

const STEPS = ['Basic Info', 'Rent & Amenities', 'Map Location', 'Photos & Submit'];

export default function OwnerAddPropertyPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    city: '',
    locality: '',
    district: '',
    state: '',
    pincode: '',
    address: '',
    landmark: '',
    type: 'PG',
    genderAllowed: 'Co-ed',
    rentMonthly: 12000,
    deposit: 20000,
    totalBeds: 6,
    availableBeds: 4,
    amenities: ['Wi-Fi', 'Power Backup'],
    roommatePreferences: ['non-smoker'],
    houseRulesText: 'No smoking indoors\nQuiet hours after 11 PM',
    latitude: 12.9352,
    longitude: 77.6245,
    imageUrlFallback: '',
  });
  const [files, setFiles] = useState([]);
  const [docFile, setDocFile] = useState(null);
  const [mapQuery, setMapQuery] = useState('');
  const [mapMatches, setMapMatches] = useState([]);
  const [locatingMap, setLocatingMap] = useState(false);
  const [mapStatus, setMapStatus] = useState('');

  const locateBestQuery = async (candidates) => {
    setLocatingMap(true);
    setMapStatus('');
    try {
      for (const q of candidates) {
        if (!q?.trim()) continue;
        const matches = await geocodeLandmark(q.trim());
        if (matches.length > 0) {
          setMapMatches(matches);
          setForm((p) => ({
            ...p,
            latitude: Number(matches[0].lat.toFixed(6)),
            longitude: Number(matches[0].lng.toFixed(6)),
          }));
          setMapStatus(`Map centered on: ${matches[0].label}`);
          return true;
        }
      }
      setMapStatus('Exact place not found in OpenStreetMap — drag the pin or click the map directly.');
      return false;
    } catch {
      setMapStatus('Could not reach map search right now — click or drag the pin on the map.');
      return false;
    } finally {
      setLocatingMap(false);
    }
  };

  useEffect(() => {
    if (
      step === 2 &&
      !isEditMode &&
      (form.city.trim() || form.pincode.trim()) &&
      form.latitude === 12.9352 &&
      form.longitude === 77.6245
    ) {
      locateBestQuery([
        [form.locality, form.city, form.district, form.state, form.pincode]
          .filter(Boolean)
          .join(', '),
        [form.city, form.district, form.state].filter(Boolean).join(', '),
        form.pincode,
        form.city,
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handlePincodeLookup = async (rawPin) => {
    const cleanPin = rawPin.replace(/\D/g, '').slice(0, 6);
    setForm((p) => ({ ...p, pincode: cleanPin }));
    if (cleanPin.length !== 6) return;
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`);
      const data = await res.json();
      const po = data?.[0]?.PostOffice?.[0];
      if (po) {
        setForm((p) => ({
          ...p,
          district: p.district || po.District || '',
          state: p.state || po.State || '',
          city: p.city || po.Division || po.District || '',
        }));
      }
    } catch {
      // Optional postal lookup fallback silently ignored
    }
  };

  useEffect(() => {
    if (!isEditMode) return;
    setLoadingExisting(true);
    api
      .get(`/properties/${id}`)
      .then(({ data }) => {
        const p = data.property;
        setForm({
          title: p.title || '',
          description: p.description || '',
          city: p.city || '',
          locality: p.locality || '',
          district: p.district || '',
          state: p.state || '',
          pincode: p.pincode || '',
          address: p.address || '',
          landmark: p.landmark || '',
          type: p.type || 'PG',
          genderAllowed: p.genderAllowed || 'Co-ed',
          rentMonthly: p.rentMonthly || 12000,
          deposit: p.deposit || 0,
          totalBeds: p.totalBeds || 1,
          availableBeds: p.availableBeds ?? 1,
          amenities: p.amenities || [],
          roommatePreferences: p.roommatePreferences || [],
          houseRulesText: (p.houseRules || []).join('\n'),
          latitude: p.location?.coordinates?.[1] ?? 12.9352,
          longitude: p.location?.coordinates?.[0] ?? 77.6245,
          imageUrlFallback: '',
        });
      })
      .catch(() => {
        setError('Unable to load property details for editing.');
      })
      .finally(() => setLoadingExisting(false));
  }, [id, isEditMode]);

  const toggleItem = (key, val) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(val)
        ? prev[key].filter((x) => x !== val)
        : [...prev[key], val],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');

      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('city', form.city);
      fd.append('locality', form.locality);
      fd.append('district', form.district);
      fd.append('state', form.state);
      fd.append('pincode', form.pincode);
      fd.append('address', form.address);
      fd.append('landmark', form.landmark);
      fd.append('type', form.type);
      fd.append('genderAllowed', form.genderAllowed);
      fd.append('rentMonthly', String(form.rentMonthly));
      fd.append('deposit', String(form.deposit));
      fd.append('totalBeds', String(form.totalBeds));
      fd.append('availableBeds', String(form.availableBeds));
      fd.append('latitude', String(form.latitude));
      fd.append('longitude', String(form.longitude));
      fd.append('amenities', JSON.stringify(form.amenities));
      fd.append('roommatePreferences', JSON.stringify(form.roommatePreferences));
      fd.append(
        'houseRules',
        JSON.stringify(
          form.houseRulesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
      if (form.imageUrlFallback.trim()) {
        fd.append('imageUrls', JSON.stringify([form.imageUrlFallback.trim()]));
      }
      for (const file of files) {
        fd.append('images', file);
      }
      if (docFile) {
        fd.append('verificationDoc', docFile);
      }

      if (isEditMode) {
        await api.put(`/properties/${id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post('/properties', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      navigate('/owner');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save property.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingExisting) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-2xl font-extrabold text-slate-900">
        {isEditMode ? 'Edit Property Information' : 'List a PG or Shared Flat'}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        {isEditMode
          ? 'Update rent, amenities, bed availability, location coordinates, or add new photos.'
          : 'Submitted listings enter the Admin Verification Queue before going live on public search.'}
      </p>

      {/* Stepper */}
      <div className="my-6 grid grid-cols-4 gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
              step === idx
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : idx < step
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            <span className="block text-[10px] uppercase">Step {idx + 1}</span>
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Property Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Emerald Residency PG — Koramangala"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Gender Allowed
                </label>
                <select
                  value={form.genderAllowed}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, genderAllowed: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                >
                  {GENDER_CATEGORIES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">City *</label>
                <input
                  type="text"
                  required
                  list="owner-city-suggestions"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="e.g. Bilaspur, Bengaluru, Pune"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <datalist id="owner-city-suggestions">
                  {CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Locality / Sector
                </label>
                <input
                  type="text"
                  value={form.locality}
                  onChange={(e) => setForm((p) => ({ ...p, locality: e.target.value }))}
                  placeholder="Koramangala 4th Block"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nearest Landmark
                </label>
                <input
                  type="text"
                  value={form.landmark}
                  onChange={(e) => setForm((p) => ({ ...p, landmark: e.target.value }))}
                  placeholder="Christ University / Metro"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  PIN Code (6 digits)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={form.pincode}
                  onChange={(e) => handlePincodeLookup(e.target.value)}
                  placeholder="e.g. 495001"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  District
                </label>
                <input
                  type="text"
                  value={form.district}
                  onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                  placeholder="e.g. Bilaspur"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  State
                </label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                  placeholder="e.g. Chhattisgarh"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Full Street Address *
              </label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="14th Main Rd, Koramangala, Bengaluru"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Description *
              </label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Describe room sharing options, meals, Wi-Fi speed, and nearby transit..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Monthly Rent (₹)
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  value={form.rentMonthly}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, rentMonthly: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Deposit (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.deposit}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deposit: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Total Beds
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.totalBeds}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, totalBeds: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Available Beds
                </label>
                <input
                  type="number"
                  min={0}
                  max={form.totalBeds}
                  value={form.availableBeds}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, availableBeds: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Amenities</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {AMENITIES.map((a) => {
                  const active = form.amenities.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleItem('amenities', a)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Ideal Roommate Lifestyle Tags
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {LIFESTYLE_TAGS.map((tag) => {
                  const active = form.roommatePreferences.includes(tag.value);
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      onClick={() => toggleItem('roommatePreferences', tag.value)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        active
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                House Rules (one per line)
              </label>
              <textarea
                rows={3}
                value={form.houseRulesText}
                onChange={(e) =>
                  setForm((p) => ({ ...p, houseRulesText: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MapPin className="h-4 w-4 text-indigo-600" />
                Click anywhere or drag the blue pin to mark exact PG coordinates
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={locatingMap}
                  onClick={() =>
                    locateBestQuery([
                      [form.landmark, form.locality, form.city, form.district, form.state, form.pincode]
                        .filter(Boolean)
                        .join(', '),
                      [form.locality, form.city, form.state].filter(Boolean).join(', '),
                      [form.city, form.district, form.state].filter(Boolean).join(', '),
                      form.pincode,
                      form.city,
                    ])
                  }
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                >
                  {locatingMap ? 'Locating...' : 'Auto-Locate Address'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setMapStatus('GPS not supported on this browser.');
                      return;
                    }
                    setMapStatus('Detecting your current GPS location...');
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setForm((p) => ({
                          ...p,
                          latitude: Number(pos.coords.latitude.toFixed(6)),
                          longitude: Number(pos.coords.longitude.toFixed(6)),
                        }));
                        setMapStatus('Map pinned to your real-time GPS location.');
                      },
                      () => {
                        setMapStatus('Location permission denied — use map search or click the map.');
                      },
                      { enableHighAccuracy: true, timeout: 8000 }
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Crosshair className="h-3 w-3" />
                  Use My GPS
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      locateBestQuery([
                        form.city && !mapQuery.toLowerCase().includes(form.city.toLowerCase())
                          ? `${mapQuery}, ${form.city}`
                          : mapQuery,
                        mapQuery,
                      ]);
                    }
                  }}
                  placeholder={`Search area, chowk, or landmark (e.g. Nehru Nagar, ${form.city || 'Bilaspur'})...`}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={locatingMap || !mapQuery.trim()}
                onClick={() =>
                  locateBestQuery([
                    form.city && !mapQuery.toLowerCase().includes(form.city.toLowerCase())
                      ? `${mapQuery}, ${form.city}`
                      : mapQuery,
                    mapQuery,
                  ])
                }
                className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
              >
                Find on Map
              </button>
            </div>

            {mapMatches.length > 1 && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {mapMatches.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setForm((p) => ({
                        ...p,
                        latitude: Number(m.lat.toFixed(6)),
                        longitude: Number(m.lng.toFixed(6)),
                      }));
                      setMapStatus(`Pinned: ${m.label}`);
                    }}
                    className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 hover:bg-indigo-50"
                  >
                    {m.label.split(',').slice(0, 3).join(', ')}
                  </button>
                ))}
              </div>
            )}

            {mapStatus && (
              <p className="rounded-lg bg-indigo-50/70 px-3 py-1.5 text-[11px] font-medium text-indigo-800">
                {mapStatus}
              </p>
            )}

            <MapPinPicker
              latitude={form.latitude}
              longitude={form.longitude}
              onChange={(lat, lng) =>
                setForm((p) => ({ ...p, latitude: lat, longitude: lng }))
              }
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, latitude: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, longitude: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-indigo-500">
              <ImagePlus className="h-8 w-8 text-indigo-600" />
              <span className="mt-2 text-sm font-bold text-slate-800">
                Upload Room & Building Photos (up to 8)
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Compressed automatically via Cloudinary / Multer pipeline
              </span>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="hidden"
              />
            </label>

            {files.length > 0 && (
              <p className="text-xs font-semibold text-emerald-700">
                {files.length} photo(s) selected: {files.map((f) => f.name).join(', ')}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Or Paste an Image URL (optional)
              </label>
              <input
                type="url"
                value={form.imageUrlFallback}
                onChange={(e) =>
                  setForm((p) => ({ ...p, imageUrlFallback: e.target.value }))
                }
                placeholder="https://images.unsplash.com/..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Ownership / Electricity Bill / Registration Proof (optional, speeds up Admin KYC)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
              />
              {docFile && (
                <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                  Selected proof: {docFile.name}
                </p>
              )}
            </div>

            <div className="rounded-xl bg-indigo-50 p-4 text-xs text-indigo-900">
              <p className="font-bold">Ready for Admin Verification</p>
              <p className="mt-1">
                {form.title || 'Untitled Listing'} • {form.type} • {form.genderAllowed} • ₹
                {form.rentMonthly}/mo • {form.availableBeds} vacant beds
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              Next Step <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Saving...'
                : isEditMode
                ? 'Save Property Changes'
                : 'Submit for Verification'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
