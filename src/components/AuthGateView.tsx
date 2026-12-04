import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Clapperboard,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { OWNER_EMAIL } from '../firebase';
import { normalizeSerialCode, type UserAccountRecord } from '../services/accessService';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateViewProps {
  firebaseUser: User | null;
  account: UserAccountRecord | null;
  loadingAuth: boolean;
  authError: string;
  onGoogleSignIn: () => Promise<void>;
  onRedeemSerial: (code: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function AuthGateView({
  firebaseUser,
  account,
  loadingAuth,
  authError,
  onGoogleSignIn,
  onRedeemSerial,
  onSignOut,
}: AuthGateViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [serialInput, setSerialInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [serialError, setSerialError] = useState('');

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeSerialCode(serialInput);
    if (!cleaned) {
      setSerialError('Masukkan kode serial 1x aktivasi yang dikirimkan oleh pemilik.');
      return;
    }
    setRedeeming(true);
    setSerialError('');
    try {
      await onRedeemSerial(cleaned);
    } catch (err) {
      setSerialError(
        err instanceof Error ? err.message : 'Gagal memverifikasi kode serial aktivasi.'
      );
    } finally {
      setRedeeming(false);
    }
  };

  const isRevoked = account?.status === 'revoked';

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 relative overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Subtle Cinema Studio Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-sky-500/12 blur-[120px]"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/35 bg-gradient-to-br from-sky-500/20 to-blue-600/25 shadow-[0_0_32px_rgba(14,165,233,0.22)]">
            <Clapperboard className="h-7 w-7 text-sky-400" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-400">
              REMIX AI STUDIO v1.0
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">
              {!firebaseUser
                ? 'Login Akun Google Terdaftar'
                : isRevoked
                  ? 'Akses Akun Dinonaktifkan'
                  : 'Aktivasi 1x Kode Serial'}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {!firebaseUser
                ? 'Hanya akun yang diizinkan pemilik atau akun Google terdaftar dengan kode serial 1x aktivasi yang dapat memasuki studio.'
                : isRevoked
                  ? 'Akses akun Google ini sedang dinonaktifkan oleh pemilik studio.'
                  : 'Akun Google Anda belum terdaftar. Masukkan kode serial 1x aktivasi yang dikirimkan oleh pemilik untuk membuka akses permanen.'}
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-2xl border border-sky-400/20 bg-[#0B1427]/95 p-6 shadow-2xl space-y-5">
          {loadingAuth ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
              <span className="text-xs font-medium">Memeriksa sesi login & lisensi akun...</span>
            </div>
          ) : !firebaseUser ? (
            <>
              <div className="space-y-2.5 rounded-xl border border-sky-400/12 bg-[#071022] p-4 text-xs text-slate-300">
                <div className="flex items-center gap-2 text-sky-300 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Proteksi Akses Studio Eksklusif</span>
                </div>
                <ul className="space-y-1.5 text-slate-400 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>Pemilik studio masuk langsung dengan akses penuh & panel lisensi.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span>
                      Pengguna lain wajib login Google lalu memasukkan kode serial (berlaku 1x
                      aktivasi per akun).
                    </span>
                  </li>
                </ul>
              </div>

              {authError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-3.5 py-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
              >
                {signingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
                    <span>Menghubungkan ke Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
                      />
                    </svg>
                    <span>Masuk dengan Akun Google</span>
                  </>
                )}
              </button>
            </>
          ) : isRevoked ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/25 p-4">
                <ShieldAlert className="h-6 w-6 shrink-0 text-rose-400" />
                <div className="text-xs leading-relaxed text-rose-100">
                  <div className="font-semibold">{firebaseUser.email}</div>
                  <p className="mt-0.5 text-rose-200/80">
                    Lisensi akun Anda dinonaktifkan. Hubungi pemilik studio ({OWNER_EMAIL}) untuk
                    mengaktifkan kembali akses Anda.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/25 bg-[#071022] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar & Ganti Akun Google</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4">
              {/* Signed-in Google Profile Bar */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/16 bg-[#071022] p-3">
                <div className="flex items-center gap-3 min-w-0">
                  {firebaseUser.photoURL ? (
                    <img
                      src={firebaseUser.photoURL}
                      alt={firebaseUser.displayName || 'Google User'}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-full object-cover border border-sky-400/30"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-xs font-bold text-sky-300">
                      {(firebaseUser.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">
                      {firebaseUser.displayName || 'Akun Google Terverifikasi'}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {firebaseUser.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Ganti</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Kode Serial Aktivasi (1x Pakai)
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-400" />
                  <input
                    type="text"
                    value={serialInput}
                    onChange={(e) => {
                      setSerialInput(e.target.value.toUpperCase());
                      setSerialError('');
                    }}
                    placeholder="RMX-XXXX-XXXX-XXXX"
                    autoComplete="off"
                    className="w-full rounded-xl border border-sky-400/25 bg-[#071022] pl-10 pr-4 py-3 font-mono text-sm font-semibold tracking-wider text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Minta kode serial aktivasi resmi kepada pemilik studio ({OWNER_EMAIL}). Setelah
                  aktif, akun Google ini tidak perlu memasukkan kode lagi di login berikutnya.
                </p>
              </div>

              {(serialError || authError) && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-3.5 py-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{serialError || authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={redeeming}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {redeeming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memverifikasi Kode Serial...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Aktifkan Akun & Masuk Studio</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* PWA Install Row */}
        <div className="flex flex-col items-center gap-2.5">
          <PWAInstallButton showGuideFallback />
          <div className="text-[11px] text-slate-500 font-mono">
            Google Auth · 1x Serial License · PWA Ready
          </div>
        </div>
      </div>
    </div>
  );
}
