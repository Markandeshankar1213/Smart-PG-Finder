import { useEffect, useRef } from 'react';

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';

/**
 * Renders an official Google Identity Services button when VITE_GOOGLE_CLIENT_ID is set.
 */
export default function GoogleAuthButton({ onCredential, onError, text = 'continue_with' }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    let cancelled = false;

    const renderButton = () => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) return;
      containerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res?.credential) {
            callbackRef.current?.(res.credential);
          } else {
            onError?.('Google Sign-In did not return a credential.');
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: containerRef.current.offsetWidth || 340,
        text,
        shape: 'pill',
      });
    };

    if (window.google?.accounts?.id) {
      renderButton();
      return () => {
        cancelled = true;
      };
    }

    let script = document.querySelector(`script[src="${GOOGLE_GSI_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GOOGLE_GSI_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', renderButton);
    return () => {
      cancelled = true;
      script?.removeEventListener('load', renderButton);
    };
  }, [clientId, text, onError]);

  if (!clientId) return null;

  return (
    <div className="mt-4">
      <div className="relative my-4 flex items-center">
        <div className="flex-1 border-t border-slate-200" />
        <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          or
        </span>
        <div className="flex-1 border-t border-slate-200" />
      </div>
      <div ref={containerRef} className="flex w-full justify-center" />
    </div>
  );
}
