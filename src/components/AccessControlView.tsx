import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  MailPlus,
  MessageSquareShare,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { OWNER_EMAIL } from '../firebase';
import {
  createOwnerSerialCode,
  removeAllowedEmail,
  removeSerialCode,
  removeUserAccount,
  setAllowedEmailStatus,
  setSerialCodeStatus,
  setUserAccountStatus,
  subscribeOwnerDirectory,
  upsertAllowedEmail,
  type AllowedEmailRecord,
  type SerialCodeRecord,
  type UserAccountRecord,
} from '../services/accessService';

interface AccessControlViewProps {
  ownerUid: string;
}

export function AccessControlView({ ownerUid }: AccessControlViewProps) {
  const [serialCodes, setSerialCodes] = useState<SerialCodeRecord[]>([]);
  const [users, setUsers] = useState<UserAccountRecord[]>([]);
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmailRecord[]>([]);
  const [loadingDir, setLoadingDir] = useState(true);
  const [error, setError] = useState('');

  // New Serial Code form
  const [codeLabel, setCodeLabel] = useState('');
  const [codeTargetEmail, setCodeTargetEmail] = useState('');
  const [creatingCode, setCreatingCode] = useState(false);
  const [lastCreatedCode, setLastCreatedCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Direct Allowlist form
  const [allowEmailInput, setAllowEmailInput] = useState('');
  const [allowNoteInput, setAllowNoteInput] = useState('');
  const [addingAllow, setAddingAllow] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setLoadingDir(true);
    setError('');
    const unsub = subscribeOwnerDirectory({
      onSerialCodes: (items) => {
        setSerialCodes(items);
        setLoadingDir(false);
      },
      onUsers: (items) => {
        setUsers(items);
        setLoadingDir(false);
      },
      onAllowedEmails: (items) => {
        setAllowedEmails(items);
        setLoadingDir(false);
      },
      onError: (err) => {
        setError(err.message);
        setLoadingDir(false);
      },
    });
    return () => unsub();
  }, []);

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCode(true);
    setError('');
    try {
      const generated = await createOwnerSerialCode(ownerUid, {
        label: codeLabel,
        allowedEmail: codeTargetEmail,
      });
      setLastCreatedCode(generated);
      setCodeLabel('');
      setCodeTargetEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat kode serial baru.');
    } finally {
      setCreatingCode(false);
    }
  };

  const handleAddAllowedEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowEmailInput.trim()) return;
    setAddingAllow(true);
    setError('');
    try {
      await upsertAllowedEmail(ownerUid, allowEmailInput, allowNoteInput);
      setAllowEmailInput('');
      setAllowNoteInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan email ke daftar izin.');
    } finally {
      setAddingAllow(false);
    }
  };

  const buildShareMessage = (item: SerialCodeRecord) => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const emailNote = item.allowedEmail
      ? `\nKhusus akun Google: ${item.allowedEmail}`
      : '\nGunakan akun Google aktif Anda saat login.';
    return `Halo! Berikut kode aktivasi 1x pakai untuk masuk ke REMIX AI STUDIO:\n\nKode Serial: ${item.code}${emailNote}\nLink Aplikasi: ${appUrl}\n\nLangkah aktivasi:\n1. Buka link aplikasi (bisa langsung Install PWA)\n2. Klik "Masuk dengan Akun Google"\n3. Masukkan kode serial di atas untuk 1x aktivasi permanen.`;
  };

  const availableCount = serialCodes.filter((c) => c.status === 'available').length;
  const usedCount = serialCodes.filter((c) => c.status === 'used').length;
  const activeUsersCount = users.filter((u) => u.status === 'active').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-amber-400">
            Owner Security Console · {OWNER_EMAIL}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Manajemen Akses & Kode Serial 1x Aktivasi
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Buat kode serial 1x pakai untuk dikirim ke pengguna baru, kelola daftar email Google
            yang diizinkan langsung, atau nonaktifkan akses akun kapan saja.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
          <span>
            Serial Tersedia: <strong className="text-emerald-300">{availableCount}</strong>
          </span>
          <span className="text-slate-600">|</span>
          <span>
            Terpakai: <strong className="text-sky-300">{usedCount}</strong>
          </span>
          <span className="text-slate-600">|</span>
          <span>
            Akun Aktif: <strong className="text-amber-300">{activeUsersCount}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Generator Row: 1x Serial Code + Direct Email Allowlist */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Generate 1x Serial Code */}
        <form
          onSubmit={handleCreateCode}
          className="xl:col-span-7 rounded-2xl border border-sky-400/20 bg-[#0B1427] p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-400/25">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Buat Kode Serial Aktivasi (1x Pakai)
              </h2>
              <p className="text-xs text-slate-400">
                Setiap kode hanya bisa digunakan 1 kali untuk mengaktifkan 1 akun Google terdaftar.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Catatan / Nama Penerima (Opsional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={codeLabel}
                onChange={(e) => setCodeLabel(e.target.value)}
                placeholder="Contoh: Klien Agensi Budi"
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Kunci ke Email Google Tertentu (Opsional)
              </label>
              <input
                type="email"
                maxLength={120}
                value={codeTargetEmail}
                onChange={(e) => setCodeTargetEmail(e.target.value)}
                placeholder="Kosongkan agar bisa untuk akun Google mana saja"
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={creatingCode}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {creatingCode ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Membuat Kode...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Generate Kode Serial 1x</span>
                </>
              )}
            </button>

            {lastCreatedCode && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/25 px-3 py-1.5 text-xs">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="font-mono font-bold text-emerald-200">{lastCreatedCode}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('latest', lastCreatedCode)}
                  className="ml-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  {copiedKey === 'latest' ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Direct Google Email Allowlist */}
        <form
          onSubmit={handleAddAllowedEmail}
          className="xl:col-span-5 rounded-2xl border border-sky-400/18 bg-[#0B1427] p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/25">
              <MailPlus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Izinkan Email Google Langsung
              </h2>
              <p className="text-xs text-slate-400">
                Email di daftar ini bisa langsung login Google tanpa memasukkan kode serial.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <input
              type="email"
              required
              maxLength={120}
              value={allowEmailInput}
              onChange={(e) => setAllowEmailInput(e.target.value)}
              placeholder="nama.pengguna@gmail.com"
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <input
              type="text"
              maxLength={120}
              value={allowNoteInput}
              onChange={(e) => setAllowNoteInput(e.target.value)}
              placeholder="Catatan (opsional, misal: Tim Editor)"
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={addingAllow}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer"
          >
            {addingAllow ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserCheck className="h-4 w-4" />
            )}
            <span>Tambahkan ke Daftar Akun Diizinkan</span>
          </button>
        </form>
      </div>

      {/* Serial Codes Table */}
      <section className="rounded-2xl border border-sky-400/18 bg-[#0B1427] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-white">
            Daftar Kode Serial Aktivasi ({serialCodes.length})
          </h2>
          {loadingDir && <Loader2 className="h-4 w-4 animate-spin text-sky-400" />}
        </div>

        {serialCodes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-400/16 bg-[#071022] p-8 text-center text-xs text-slate-400">
            Belum ada kode serial. Klik &ldquo;Generate Kode Serial 1x&rdquo; di atas untuk membuat
            kode baru dan mengirimkannya ke pengguna.
          </div>
        ) : (
          <div className="space-y-2.5">
            {serialCodes.map((item) => {
              const isBusy = busyId === item.code;
              return (
                <div
                  key={item.code}
                  className="flex flex-col gap-3 rounded-xl border border-sky-400/14 bg-[#071022] p-3.5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-white tracking-wide">
                        {item.code}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          item.status === 'available'
                            ? 'text-emerald-400'
                            : item.status === 'used'
                              ? 'text-sky-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {item.status === 'available'
                          ? '● Tersedia (Siap 1x Pakai)'
                          : item.status === 'used'
                            ? `● Sudah Terpakai oleh ${item.usedByEmail || item.usedByUid}`
                            : '● Dicabut'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                      {item.label && <span>Catatan: {item.label}</span>}
                      <span>
                        Target:{' '}
                        <strong className="text-slate-300">
                          {item.allowedEmail || 'Bebas (1 Akun Google)'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === 'available' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopy(`code-${item.code}`, item.code)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#0B1427] px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
                        >
                          {copiedKey === `code-${item.code}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>Salin Kode</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`msg-${item.code}`, buildShareMessage(item))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          {copiedKey === `msg-${item.code}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <MessageSquareShare className="h-3.5 w-3.5" />
                          )}
                          <span>Salin Pesan Kirim</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(item.code);
                            try {
                              await setSerialCodeStatus(item.code, 'revoked');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>Cabut</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(item.code);
                        try {
                          await removeSerialCode(item.code);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label={`Hapus kode ${item.code}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/25 bg-rose-950/20 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Registered Users & Pre-Approved Allowlist */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Registered / Activated Users */}
        <section className="xl:col-span-7 rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-400" />
            <h2 className="font-display text-base font-bold text-white">
              Akun Google Terdaftar ({users.length})
            </h2>
          </div>

          <div className="space-y-2.5">
            {users.map((u) => {
              const isSelfOwner = u.role === 'owner' || u.uid === ownerUid;
              const isBusy = busyId === u.uid;
              return (
                <div
                  key={u.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/12 bg-[#071022] p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {u.photoURL ? (
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded-full object-cover border border-sky-400/25"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15 font-display text-xs font-bold text-sky-300">
                        {u.displayName[0]?.toUpperCase() || 'U'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-white">
                          {u.displayName}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-semibold uppercase ${
                            u.role === 'owner'
                              ? 'text-amber-300'
                              : u.status === 'active'
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {u.role === 'owner'
                            ? 'Owner'
                            : u.status === 'active'
                              ? 'Aktif'
                              : 'Dinonaktifkan'}
                        </span>
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-400">
                        {u.email} · {u.activatedWithCode}
                      </div>
                    </div>
                  </div>

                  {!isSelfOwner && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(u.uid);
                          try {
                            await setUserAccountStatus(
                              u.uid,
                              u.status === 'active' ? 'revoked' : 'active'
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          u.status === 'active'
                            ? 'border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                            : 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20'
                        }`}
                      >
                        {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan Kembali'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(u.uid);
                          try {
                            await removeUserAccount(u.uid);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        aria-label={`Hapus akun ${u.email}`}
                        className="rounded-lg border border-rose-500/25 bg-rose-950/20 p-1.5 text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Direct Pre-Approved Email Allowlist */}
        <section className="xl:col-span-5 rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-bold text-white">
              Daftar Email Diizinkan ({allowedEmails.length})
            </h2>
          </div>

          {allowedEmails.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-400/16 bg-[#071022] p-6 text-center text-xs text-slate-400">
              Belum ada email tambahan di daftar izin langsung.
            </div>
          ) : (
            <div className="space-y-2.5">
              {allowedEmails.map((entry) => {
                const isBusy = busyId === entry.emailKey;
                return (
                  <div
                    key={entry.emailKey}
                    className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/12 bg-[#071022] p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-white">
                        {entry.email}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {entry.note || 'Izin masuk langsung'} ·{' '}
                        <span
                          className={
                            entry.status === 'active' ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {entry.status === 'active' ? 'Aktif' : 'Dicabut'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(entry.emailKey);
                          try {
                            await setAllowedEmailStatus(
                              entry.emailKey,
                              entry.status === 'active' ? 'revoked' : 'active'
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="rounded-lg border border-sky-400/25 bg-[#0B1427] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer"
                      >
                        {entry.status === 'active' ? 'Cabut' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(entry.emailKey);
                          try {
                            await removeAllowedEmail(entry.emailKey);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        aria-label={`Hapus ${entry.email}`}
                        className="rounded-lg border border-rose-500/25 bg-rose-950/20 p-1.5 text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
