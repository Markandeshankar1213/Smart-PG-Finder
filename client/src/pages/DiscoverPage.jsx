import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BellRing,
  Crosshair,
  Filter,
  List,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { api, geocodeLandmark } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import {
  AMENITIES,
  GENDER_CATEGORIES,
  LIFESTYLE_TAGS,
  PROPERTY_TYPES,
  formatCurrency,
} from '../constants/options.js';
import PropertyCard from '../components/PropertyCard.jsx';
import PropertyMap from '../components/PropertyMap.jsx';
import CompareModal from '../components/CompareModal.jsx';

const DEFAULT_FILTERS = {
  search: '',
  city: '',
  type: '',
  genderAllowed: '',
  maxRent: 35000,
  amenities: [],
  lifestyleTags: [],
  onlyAvailable: false,
  sort: 'relevance',
};

export default function DiscoverPage() {
  const navigate = useNavigate();
  const { user, toggleWishlist } = useAuthStore();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [highlightedId, setHighlightedId] = useState(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showMap, setShowMap] = useState(false); // Clean grid default; user can toggle Map View anytime
  const [dbCities, setDbCities] = useState([]);
  const [dbHubs, setDbHubs] = useState([]);

  // Landmark Radius Search state
  const [landmarkQuery, setLandmarkQuery] = useState('');
  const [landmarkResults, setLandmarkResults] = useState([]);
  const [landmarkPin, setLandmarkPin] = useState(null);
  const [radiusKm, setRadiusKm] = useState(5);
  const [pinDropMode, setPinDropMode] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [compareItems, setCompareItems] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [savingSearchAlert, setSavingSearchAlert] = useState(false);
  const [searchAlertFeedback, setSearchAlertFeedback] = useState('');

  const hasAlertableFilters = Boolean(
    filters.city || filters.type || filters.genderAllowed || filters.maxRent < 35000
  );
  const canSubscribeAlerts = !user || user.role === 'tenant';

  const handleCreateSearchAlert = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      setSavingSearchAlert(true);
      setSearchAlertFeedback('');
      const payload = {};
      if (filters.city) payload.city = filters.city;
      if (filters.type) payload.type = filters.type;
      if (filters.genderAllowed) payload.genderAllowed = filters.genderAllowed;
      if (filters.maxRent < 35000) payload.maxRent = filters.maxRent;
      const { data } = await api.post('/alerts/search', payload);
      setSearchAlertFeedback(
        data.message || 'Alert saved! You will be emailed when a matching bed opens.'
      );
    } catch (err) {
      setSearchAlertFeedback(
        err.response?.data?.message || 'Could not save search alert.'
      );
    } finally {
      setSavingSearchAlert(false);
    }
  };

  // Debounce text search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const fetchProperties = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        sort: filters.sort,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.city) params.city = filters.city;
      if (filters.type) params.type = filters.type;
      if (filters.genderAllowed) params.genderAllowed = filters.genderAllowed;
      if (filters.maxRent < 35000) params.maxRent = filters.maxRent;
      if (filters.amenities.length) params.amenities = filters.amenities.join(',');
      if (filters.lifestyleTags.length) {
        params.lifestyleTags = filters.lifestyleTags.join(',');
      }
      if (filters.onlyAvailable) params.onlyAvailable = 'true';

      if (landmarkPin) {
        params.lat = landmarkPin.lat;
        params.lng = landmarkPin.lng;
        params.radiusKm = radiusKm;
      }

      const { data } = await api.get('/properties', { params });
      setProperties(data.properties || []);
    } catch (err) {
      console.error('Failed to load properties:', err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters, landmarkPin, radiusKm]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  useEffect(() => {
    api
      .get('/properties/meta')
      .then(({ data }) => {
        setDbCities(data.cities || []);
        setDbHubs(data.hubs || []);
      })
      .catch(() => {});
  }, []);

  const toggleArrayFilter = (key, value) => {
    setFilters((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists
          ? prev[key].filter((item) => item !== value)
          : [...prev[key], value],
      };
    });
  };

  const handleLandmarkSearch = async (e) => {
    e.preventDefault();
    if (!landmarkQuery.trim()) return;
    try {
      setGeocoding(true);
      const matches = await geocodeLandmark(landmarkQuery.trim());
      setLandmarkResults(matches);
      if (matches.length > 0) {
        setLandmarkPin({
          lat: matches[0].lat,
          lng: matches[0].lng,
          name: matches[0].label.split(',')[0],
        });
      }
    } catch {
      // Fall back to database landmarks matching
      const preset = dbHubs.find((l) =>
        l.name.toLowerCase().includes(landmarkQuery.toLowerCase())
      );
      if (preset) {
        setLandmarkPin(preset);
      }
    } finally {
      setGeocoding(false);
    }
  };

  const handleResetAll = () => {
    setFilters(DEFAULT_FILTERS);
    setLandmarkPin(null);
    setLandmarkQuery('');
    setLandmarkResults([]);
    setPinDropMode(false);
    setGpsError('');
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('GPS location is not supported by your browser.');
      return;
    }
    setGpsError('');
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLandmarkPin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          name: 'Near Me (GPS)',
        });
        setLandmarkQuery('Near Me (GPS)');
        setPinDropMode(false);
        setLocatingGps(false);
      },
      () => {
        setGpsError('Location permission denied. Please allow GPS access or search by landmark.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleCompare = (prop) => {
    setCompareItems((prev) => {
      const exists = prev.some((item) => item._id === prop._id);
      if (exists) return prev.filter((item) => item._id !== prop._id);
      if (prev.length >= 3) {
        return [...prev.slice(1), prop];
      }
      return [...prev, prop];
    });
  };

  const savedIds = new Set(
    (user?.savedProperties || []).map((p) => (typeof p === 'string' ? p : p._id))
  );

  const handleWishlist = async (propertyId) => {
    if (!user) {
      alert('Please sign in to save properties to your wishlist.');
      return;
    }
    await toggleWishlist(propertyId);
  };

  const activeFilterCount =
    (filters.city ? 1 : 0) +
    (filters.type ? 1 : 0) +
    (filters.genderAllowed ? 1 : 0) +
    (filters.maxRent < 35000 ? 1 : 0) +
    filters.amenities.length +
    filters.lifestyleTags.length +
    (filters.onlyAvailable ? 1 : 0) +
    (landmarkPin ? 1 : 0);

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6">
      {/* Filter & Landmark Bar */}
      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:gap-3">
          {/* Keyword search + Mobile Filter/Reset row */}
          <div className="flex items-center gap-2 md:col-span-4">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                placeholder="Search PG, flat, locality, or college..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold md:hidden ${
                showMobileFilters || activeFilterCount > 0
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>

          <div
            className={`${
              showMobileFilters ? 'grid' : 'hidden'
            } grid-cols-1 gap-2.5 sm:grid-cols-3 md:col-span-8 md:grid md:grid-cols-8 md:gap-3`}
          >
          {/* City */}
          <div className="md:col-span-2">
            <input
              type="text"
              list="discover-city-options"
              value={filters.city}
              onChange={(e) => setFilters((p) => ({ ...p, city: e.target.value }))}
              placeholder="All Cities (type any)..."
              aria-label="Filter by city"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <datalist id="discover-city-options">
              {dbCities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Type */}
          <div className="md:col-span-2">
            <select
              value={filters.type}
              onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="">All Types</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Gender */}
          <div className="md:col-span-2">
            <select
              value={filters.genderAllowed}
              onChange={(e) =>
                setFilters((p) => ({ ...p, genderAllowed: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="">Any Gender</option>
              {GENDER_CATEGORIES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* More Filters + Reset */}
          <div className="flex items-center gap-2 sm:col-span-3 md:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                showAdvancedFilters
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>More</span>
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              title="Reset all filters"
              className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          </div>
        </div>

        {/* Landmark Radius Search Row */}
        <div
          className={`${
            showMobileFilters ? 'flex' : 'hidden'
          } mt-3 flex-col gap-3 border-t border-slate-100 pt-3 md:flex lg:flex-row lg:items-center lg:justify-between`}
        >
          <form onSubmit={handleLandmarkSearch} className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full min-w-0 flex-1 sm:min-w-[230px]">
              <Crosshair className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-500" />
              <input
                type="text"
                value={landmarkQuery}
                onChange={(e) => setLandmarkQuery(e.target.value)}
                placeholder="Landmark radius search (e.g. Christ University, Metro)..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={geocoding}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
            >
              {geocoding ? 'Locating...' : 'Find Near Landmark'}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !pinDropMode;
                setPinDropMode(next);
                if (next) setShowMap(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                pinDropMode
                  ? 'border-rose-600 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {pinDropMode ? 'Cancel Pin Drop' : 'Drop Map Pin'}
            </button>
            {landmarkPin && (
              <button
                type="button"
                onClick={() => {
                  setLandmarkPin(null);
                  setLandmarkResults([]);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
              >
                <span>{landmarkPin.name}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          {/* Radius Slider + Rent Slider */}
          <div className="flex flex-wrap items-center gap-4">
            {landmarkPin && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Radius: <span className="text-indigo-600">{radiusKm} km</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="h-1.5 w-24 accent-indigo-600"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">
                Max Rent:{' '}
                <span className="text-indigo-600">
                  {filters.maxRent >= 35000 ? 'Any' : formatCurrency(filters.maxRent)}
                </span>
              </span>
              <input
                type="range"
                min={5000}
                max={35000}
                step={1000}
                value={filters.maxRent}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, maxRent: Number(e.target.value) }))
                }
                className="h-1.5 w-28 accent-indigo-600"
              />
            </div>
          </div>
        </div>

        {/* Quick GPS Near Me + Dynamic Landmark Chips */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locatingGps}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
              landmarkPin?.name === 'Near Me (GPS)'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <LocateFixed className="h-3 w-3" />
            <span>{locatingGps ? 'Locating...' : 'Near Me (GPS)'}</span>
          </button>

          {dbHubs.length > 0 && (
            <span className="shrink-0 pl-1 text-[11px] font-semibold text-slate-400">
              Popular Hubs:
            </span>
          )}
          {dbHubs.map((hub) => (
            <button
              key={`${hub.name}-${hub.city}`}
              type="button"
              onClick={() => {
                setLandmarkPin(hub);
                setLandmarkQuery(hub.name);
                setPinDropMode(false);
              }}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                landmarkPin?.name === hub.name
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {hub.name}
              {hub.city ? ` · ${hub.city}` : ''}
            </button>
          ))}
        </div>

        {gpsError && (
          <p className="mt-2 text-xs font-medium text-rose-600">{gpsError}</p>
        )}

        {landmarkResults.length > 1 && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <span className="text-slate-500">Matches:</span>
            {landmarkResults.map((m, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setLandmarkPin({ lat: m.lat, lng: m.lng, name: m.label.split(',')[0] })
                }
                className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 hover:bg-indigo-50"
              >
                {m.label.split(',').slice(0, 2).join(', ')}
              </button>
            ))}
          </div>
        )}

        {/* Expanded Amenities & Roommate Lifestyle Filters */}
        {showAdvancedFilters && (
          <div
            className={`${
              showMobileFilters ? 'grid' : 'hidden'
            } mt-4 grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid md:grid-cols-2`}
          >
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Filter className="h-3.5 w-3.5" /> Amenities
              </p>
              <div className="flex flex-wrap gap-1.5">
                {AMENITIES.map((amenity) => {
                  const active = filters.amenities.includes(amenity);
                  return (
                    <button
                      key={amenity}
                      type="button"
                      onClick={() => toggleArrayFilter('amenities', amenity)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {amenity}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Roommate Lifestyle Preferences
              </p>
              <div className="flex flex-wrap gap-1.5">
                {LIFESTYLE_TAGS.map((tag) => {
                  const active = filters.lifestyleTags.includes(tag.value);
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      onClick={() => toggleArrayFilter('lifestyleTags', tag.value)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={filters.onlyAvailable}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, onlyAvailable: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Show only properties with vacant beds
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Results Toolbar with Optional Map View Toggle */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-700">
          {loading
            ? 'Searching verified accommodations...'
            : `${properties.length} verified stay${
                properties.length === 1 ? '' : 's'
              } found`}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {canSubscribeAlerts && hasAlertableFilters && (
            <button
              type="button"
              onClick={handleCreateSearchAlert}
              disabled={savingSearchAlert}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 shadow-sm transition hover:bg-amber-100 disabled:opacity-50"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>{savingSearchAlert ? 'Saving...' : 'Get Bed Alerts'}</span>
            </button>
          )}

          <select
            value={filters.sort}
            onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value }))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="relevance">Sort: Recommended</option>
            <option value="rent_asc">Rent: Low to High</option>
            <option value="rent_desc">Rent: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-sm transition ${
              showMap
                ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showMap ? (
              <>
                <List className="h-4 w-4" />
                <span>Hide Map</span>
              </>
            ) : (
              <>
                <MapIcon className="h-4 w-4 text-indigo-600" />
                <span>Show Map View</span>
              </>
            )}
          </button>
        </div>
      </div>

      {searchAlertFeedback && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          <span className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-amber-600" />
            <span>{searchAlertFeedback}</span>
            {user && (
              <Link to="/tenant" className="font-bold underline hover:text-amber-700">
                Manage in Dashboard
              </Link>
            )}
          </span>
          <button
            type="button"
            onClick={() => setSearchAlertFeedback('')}
            className="text-amber-700 hover:text-amber-900"
            aria-label="Dismiss alert message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Discovery Layout: Clean Grid by Default, Split Screen when Map View is Enabled */}
      <div
        className={
          showMap ? 'grid grid-cols-1 gap-5 lg:grid-cols-12' : 'block'
        }
      >
        {/* Property Cards */}
        <div className={showMap ? 'space-y-3 lg:col-span-7' : ''}>
          {loading ? (
            <div
              className={
                showMap
                  ? 'space-y-3'
                  : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'
              }
            >
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-display text-base font-bold text-slate-800">
                No verified listings found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {filters.search || filters.city || filters.type || filters.genderAllowed || landmarkPin
                  ? 'Try adjusting your filters or increasing your search radius.'
                  : 'Verified PGs and shared flats added by property owners will appear here once approved by an admin.'}
              </p>
              {(filters.search || filters.city || filters.type || filters.genderAllowed || landmarkPin) && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Reset All Filters
                  </button>
                  {canSubscribeAlerts && hasAlertableFilters && (
                    <button
                      type="button"
                      onClick={handleCreateSearchAlert}
                      disabled={savingSearchAlert}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      <span>
                        {savingSearchAlert ? 'Saving...' : 'Notify Me When Available'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div
              className={
                showMap
                  ? 'space-y-3'
                  : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'
              }
            >
              {properties.map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  layout={showMap ? 'row' : 'grid'}
                  isSelected={highlightedId === prop._id}
                  isSaved={savedIds.has(prop._id)}
                  isCompared={compareItems.some((item) => item._id === prop._id)}
                  onToggleCompare={handleToggleCompare}
                  onHover={setHighlightedId}
                  onToggleWishlist={handleWishlist}
                />
              ))}
            </div>
          )}
        </div>

        {/* Optional Interactive Map Panel */}
        {showMap && (
          <div className="order-first lg:order-last lg:col-span-5">
            <div className="h-[340px] lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]">
              <PropertyMap
                properties={properties}
                highlightedId={highlightedId}
                onSelectProperty={setHighlightedId}
                landmarkPin={landmarkPin}
                radiusKm={radiusKm}
                pinDropMode={pinDropMode}
                onMapPinDrop={(pin) => {
                  setLandmarkPin(pin);
                  setPinDropMode(false);
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Floating Compare Tray */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-30 flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-3 text-white shadow-2xl">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-bold sm:text-sm">
              <ArrowLeftRight className="h-4 w-4 text-indigo-400" />
              <span>Compare Stays ({compareItems.length}/3)</span>
            </p>
            <p className="truncate text-[11px] text-slate-300">
              {compareItems.map((p) => p.title).join(' • ')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareItems([])}
              className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareItems.length < 2}
              onClick={() => setShowCompareModal(true)}
              className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {compareItems.length < 2 ? 'Select 1 more' : 'Compare Now'}
            </button>
          </div>
        </div>
      )}

      {showCompareModal && (
        <CompareModal
          items={compareItems}
          onRemove={(id) =>
            setCompareItems((prev) => {
              const next = prev.filter((item) => item._id !== id);
              if (next.length < 2) setShowCompareModal(false);
              return next;
            })
          }
          onClear={() => {
            setCompareItems([]);
            setShowCompareModal(false);
          }}
          onClose={() => setShowCompareModal(false)}
        />
      )}
    </div>
  );
}
