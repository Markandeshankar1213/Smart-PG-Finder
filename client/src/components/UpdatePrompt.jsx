import { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';

export default function UpdatePrompt() {
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';

    const checkForUpdate = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.buildId && currentBuildId && data.buildId !== currentBuildId) {
          setUpdateReady(true);
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const handleSwUpdate = () => setUpdateReady(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    };

    window.addEventListener('smartpg:update-available', handleSwUpdate);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(checkForUpdate, 60 * 1000);

    return () => {
      window.removeEventListener('smartpg:update-available', handleSwUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, []);

  if (!updateReady || dismissed) return null;

  const handleApplyUpdate = async () => {
    setUpdating(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Proceed with hard reload fallback
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xl"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold text-slate-900">
          New Update Available
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          A newer version of SmartPG is ready with the latest improvements.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleApplyUpdate}
            disabled={updating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
            {updating ? 'Updating...' : 'Update Now'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
          >
            Later
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update prompt"
        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
