import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  showGuideFallback?: boolean;
}

export function PWAInstallButton({
  compact = false,
  showGuideFallback = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !showGuideFallback) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 font-semibold text-sky-200 transition hover:bg-sky-500/25 cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        {isIOS ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        <span>{isIOS ? 'Install di iOS' : 'Install Aplikasi (PWA)'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md rounded-2xl border border-sky-400/25 bg-[#0B152A] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {isIOS ? 'Install di iPhone / iPad (Safari)' : 'Cara Install Aplikasi (PWA)'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Jalankan REMIX AI STUDIO seperti aplikasi native layar penuh tanpa bilah browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-slate-200">
                <li>
                  Buka aplikasi ini di <strong>Safari</strong> (bukan browser dalam aplikasi).
                </li>
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-slate-200">
                <li>
                  Buka alamat aplikasi langsung di tab browser utama (Chrome / Edge / Android Chrome)
                  bukan di dalam iframe preview.
                </li>
                <li>
                  Klik ikon <strong>Install App</strong> di ujung kanan address bar, atau ketuk menu
                  titik tiga lalu pilih <strong>Tambahkan ke Layar Utama / Install App</strong>.
                </li>
                <li>
                  Setelah terpasang, ikon <strong>RemixAI</strong> akan muncul di layar utama atau
                  desktop Anda.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-sky-500 py-2 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-950/90 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-md">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Mode Offline — Data cache lokal sedang digunakan.</span>
    </div>
  );
}
