"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, Loader2, Lock, Plus, RefreshCw, Search, ShieldCheck, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/cloud/auth";
import {
  generatePassword,
  loadVaultRow,
  newVaultEntry,
  openVault,
  passwordStrength,
  saveVaultRow,
  sealVault,
  validateVaultPassphrase,
  type VaultEntry,
  type VaultRow,
} from "@/lib/cloud/vault";
import { Field, FormDialog, InlineError, inputCls, primaryBtn, softBtn, tinyInputCls } from "./form";

type Phase = "loading" | "empty" | "locked" | "unlocked" | "error";

export function VaultPanel() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>("loading");
  const [row, setRow] = useState<VaultRow | null>(null);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [editor, setEditor] = useState<{ open: boolean; entry?: VaultEntry }>({ open: false });
  const [passphraseOpen, setPassphraseOpen] = useState(false);
  const passphraseRef = useRef<string | null>(null);

  const lock = useCallback(() => {
    passphraseRef.current = null;
    setEntries([]);
    setRevealed({});
    setPhase(row ? "locked" : "empty");
  }, [row]);

  useEffect(() => {
    passphraseRef.current = null;
    setEntries([]);
    setRevealed({});
    setRow(null);
    if (!user) {
      setPhase("loading");
      return;
    }
    let cancelled = false;
    setPhase("loading");
    setError(null);
    void loadVaultRow(user.id).then((result) => {
      if (cancelled) return;
      if (result.error) {
        setError(result.error);
        setPhase("error");
        return;
      }
      setRow(result.row);
      setPhase(result.row ? "locked" : "empty");
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) lock();
  }, [user, lock]);

  useEffect(() => {
    if (phase !== "unlocked") return;
    const timer = window.setTimeout(() => {
      passphraseRef.current = null;
      setEntries([]);
      setRevealed({});
      setPhase(row ? "locked" : "empty");
      toast.info("Password bank locked after 10 minutes.");
    }, 10 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [phase, row, entries]);

  const persist = useCallback(
    async (nextEntries: VaultEntry[]) => {
      const userId = user?.id;
      const passphrase = passphraseRef.current;
      if (!userId || !passphrase || !row) return false;
      setBusy(true);
      setError(null);
      try {
        const sealed = await sealVault(passphrase, nextEntries, userId, { salt: row.salt, iterations: row.iterations });
        const result = await saveVaultRow(userId, sealed);
        if (result.error || !result.row) throw new Error(result.error ?? "Could not save the password bank.");
        setRow(result.row);
        setEntries(nextEntries);
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not save the password bank.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [user?.id, row],
  );

  const visibleEntries = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return entries;
    return entries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(term) ||
        entry.username.toLowerCase().includes(term) ||
        entry.url.toLowerCase().includes(term) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(term)),
    );
  }, [entries, search]);

  const copy = useCallback(async (value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied. Clear your clipboard when you are done.`);
    } catch {
      toast.error("Clipboard access was blocked by this browser.");
    }
  }, []);

  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-trim/50 bg-paper-deep/40 p-5 text-center">
        <KeyRound className="mx-auto h-7 w-7 text-trim-deep" aria-hidden />
        <p className="mt-2 font-display text-base text-ink">Sign in to use the password bank</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          Entries are encrypted with a passphrase you choose, so the vault can follow you to your other devices without the server
          ever seeing a password.
        </p>
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="grid min-h-[220px] place-items-center text-center">
        <div>
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-trim-deep" aria-hidden />
          <p className="mt-2 text-[11px] text-ink-soft">Checking this account&apos;s vault…</p>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="space-y-3">
        <InlineError>{error ?? "The password bank could not be loaded."}</InlineError>
        <button
          type="button"
          className={softBtn}
          onClick={() => {
            if (!user) return;
            setPhase("loading");
            void loadVaultRow(user.id).then((result) => {
              setRow(result.row);
              setPhase(result.error ? "error" : result.row ? "locked" : "empty");
              setError(result.error ?? null);
            });
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Try again
        </button>
      </div>
    );
  }

  if (phase === "empty") {
    return (
      <CreateVault
        busy={busy}
        error={error}
        onCreate={async (passphrase) => {
          const validation = validateVaultPassphrase(passphrase);
          if (validation) {
            setError(validation);
            return;
          }
          setBusy(true);
          setError(null);
          try {
            const sealed = await sealVault(passphrase, [], user.id);
            const result = await saveVaultRow(user.id, sealed);
            if (result.error || !result.row) throw new Error(result.error ?? "Could not create the vault.");
            passphraseRef.current = passphrase;
            setRow(result.row);
            setEntries([]);
            setPhase("unlocked");
            toast.success("Password bank created. Save the passphrase somewhere safe.");
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Could not create the vault.");
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  }

  if (phase === "locked") {
    return (
      <UnlockVault
        busy={busy}
        error={error}
        entryCount={row?.entry_count ?? 0}
        onUnlock={async (passphrase) => {
          if (!row) return;
          setBusy(true);
          setError(null);
          try {
            const opened = await openVault(passphrase, row, user.id);
            passphraseRef.current = passphrase;
            setEntries(opened);
            setPhase("unlocked");
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "That passphrase does not unlock this vault.");
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-trim/35 bg-paper-deep/50 px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-[#5e8a3a]" aria-hidden /> Unlocked in this tab
        </span>
        <span className="text-[10px] text-ink-soft">{entries.length} entries</span>
        <div className="ml-auto flex gap-1.5">
          <button type="button" className={softBtn} onClick={() => setPassphraseOpen(true)}>
            <KeyRound className="h-3.5 w-3.5" aria-hidden /> Passphrase
          </button>
          <button type="button" className={softBtn} onClick={lock}>
            <Lock className="h-3.5 w-3.5" aria-hidden /> Lock
          </button>
        </div>
      </div>

      {error ? <InlineError>{error}</InlineError> : null}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-[180px] flex-1 items-center gap-1.5 rounded-xl border border-trim/35 bg-paper px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-trim-deep" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search entries…"
            aria-label="Search password entries"
            className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-ink-soft/60"
          />
        </label>
        <button type="button" className={primaryBtn} onClick={() => setEditor({ open: true })}>
          <Plus className="h-3.5 w-3.5" aria-hidden /> Entry
        </button>
      </div>

      {visibleEntries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-trim/40 bg-paper/60 p-4 text-center text-[11px] text-ink-soft">
          {entries.length === 0 ? "Your vault is empty. Add the first login." : "Nothing matches that search."}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {visibleEntries.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-trim/30 bg-paper/80 p-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-ink">{entry.title || "Untitled login"}</p>
                  <p className="truncate text-[10px] text-ink-soft">
                    {entry.username || "No username"}
                    {entry.url ? ` · ${entry.url.replace(/^https?:\/\//, "").split("/")[0]}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" className="rounded p-1.5 text-ink-soft hover:bg-butter/50" title="Copy username" aria-label={`Copy username for ${entry.title}`} onClick={() => void copy(entry.username, "Username")}>
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="rounded p-1.5 text-ink-soft hover:bg-butter/50" title="Edit entry" aria-label={`Edit ${entry.title}`} onClick={() => setEditor({ open: true, entry })}>
                    <Wand2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-trim/25 bg-paper-deep/60 px-2 py-1 font-mono text-[11px] text-ink">
                  {revealed[entry.id] ? entry.password : "•".repeat(Math.min(18, Math.max(10, entry.password.length)))}
                </code>
                <button type="button" className="rounded p-1.5 text-ink-soft hover:bg-butter/50" aria-label={revealed[entry.id] ? "Hide password" : "Show password"} onClick={() => setRevealed((current) => ({ ...current, [entry.id]: !current[entry.id] }))}>
                  {revealed[entry.id] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button type="button" className="rounded p-1.5 text-ink-soft hover:bg-butter/50" aria-label={`Copy password for ${entry.title}`} onClick={() => void copy(entry.password, "Password")}>
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="rounded p-1.5 text-ink-soft hover:bg-strawberry/40"
                  aria-label={`Delete ${entry.title}`}
                  onClick={() => {
                    if (!window.confirm(`Delete “${entry.title || "Untitled login"}” from the vault?`)) return;
                    void persist(entries.filter((item) => item.id !== entry.id)).then((ok) => {
                      if (ok) toast.success("Entry deleted.");
                    });
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {entry.notes ? <p className="mt-1 line-clamp-2 text-[10px] text-ink-soft">{entry.notes}</p> : null}
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-2.5 text-[10px] leading-relaxed text-ink-soft">
        <p className="font-semibold text-ink">How this vault is protected</p>
        <p>
          Entries are encrypted in this browser with AES-256-GCM, using a key derived from your passphrase (PBKDF2, {row?.iterations ?? 310000} rounds).
          Only the salt, IV and ciphertext are stored in Enter Cloud. The passphrase is held in memory while unlocked and is never sent
          to the server. There is no recovery if you forget it, and this vault does not autofill websites.
        </p>
      </div>

      {editor.open ? (
        <EntryDialog
          key={editor.entry?.id ?? "new-entry"}
          open={editor.open}
          entry={editor.entry}
          busy={busy}
          onOpenChange={(open) => setEditor({ open, entry: open ? editor.entry : undefined })}
          onSave={async (entry) => {
            const next = editor.entry ? entries.map((item) => (item.id === entry.id ? entry : item)) : [...entries, entry];
            const ok = await persist(next);
            if (ok) {
              setEditor({ open: false });
              toast.success(editor.entry ? "Entry updated." : "Entry added.");
            }
          }}
        />
      ) : null}

      {passphraseOpen ? (
        <ChangePassphrase
          open={passphraseOpen}
          busy={busy}
          onClose={() => setPassphraseOpen(false)}
          onChange={async (nextPassphrase) => {
            if (!user || !row) return;
            setBusy(true);
            setError(null);
            try {
              const sealed = await sealVault(nextPassphrase, entries, user.id);
              const result = await saveVaultRow(user.id, sealed);
              if (result.error || !result.row) throw new Error(result.error ?? "Could not change the passphrase.");
              passphraseRef.current = nextPassphrase;
              setRow(result.row);
              setPassphraseOpen(false);
              toast.success("Passphrase changed. Other devices must unlock with the new one.");
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Could not change the passphrase.");
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

function CreateVault({ busy, error, onCreate }: { busy: boolean; error: string | null; onCreate: (passphrase: string) => Promise<void> }) {
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const strength = passwordStrength(passphrase);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-trim/35 bg-paper-deep/40 p-4">
        <div className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-5 w-5 text-trim-deep" aria-hidden />
          <div>
            <p className="font-display text-base text-ink">Create your password bank</p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
              Choose a passphrase for the vault. It is separate from your Google sign-in. Entries are encrypted in this browser;
              only ciphertext is uploaded. If you forget this passphrase, the vault cannot be recovered.
            </p>
          </div>
        </div>
      </div>
      <Field label="Vault passphrase" hint="At least 12 characters, with letters and a number.">
        <input type="password" className={inputCls} value={passphrase} autoComplete="new-password" onChange={(event) => setPassphrase(event.target.value)} />
      </Field>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((index) => (
            <span key={index} className={cn("h-1.5 flex-1 rounded-full", index < strength.score ? "bg-[#7aa34a]" : "bg-trim/20")} />
          ))}
        </div>
        <span className="text-[10px] font-semibold text-ink-soft">{strength.label}</span>
      </div>
      <Field label="Confirm passphrase">
        <input type="password" className={inputCls} value={confirm} autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
      </Field>
      {localError ? <InlineError>{localError}</InlineError> : null}
      {error ? <InlineError>{error}</InlineError> : null}
      <button
        type="button"
        className={primaryBtn + " w-full justify-center"}
        disabled={busy}
        onClick={() => {
          if (passphrase !== confirm) {
            setLocalError("The passphrases do not match.");
            return;
          }
          const validation = validateVaultPassphrase(passphrase);
          if (validation) {
            setLocalError(validation);
            return;
          }
          setLocalError(null);
          void onCreate(passphrase);
        }}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ShieldCheck className="h-3.5 w-3.5" aria-hidden />}
        Create encrypted vault
      </button>
    </div>
  );
}

function UnlockVault({
  busy,
  error,
  entryCount,
  onUnlock,
}: {
  busy: boolean;
  error: string | null;
  entryCount: number;
  onUnlock: (passphrase: string) => Promise<void>;
}) {
  const [passphrase, setPassphrase] = useState("");
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-trim/35 bg-paper-deep/40 p-4 text-center">
        <Lock className="mx-auto h-6 w-6 text-trim-deep" aria-hidden />
        <p className="mt-2 font-display text-base text-ink">Password bank is locked</p>
        <p className="mt-1 text-[11px] text-ink-soft">
          {entryCount} encrypted entr{entryCount === 1 ? "y" : "ies"} · unlock with your vault passphrase.
        </p>
      </div>
      <Field label="Vault passphrase">
        <input
          type="password"
          className={inputCls}
          value={passphrase}
          autoComplete="current-password"
          onChange={(event) => setPassphrase(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && passphrase) void onUnlock(passphrase);
          }}
        />
      </Field>
      {error ? <InlineError>{error}</InlineError> : null}
      <button type="button" className={primaryBtn + " w-full justify-center"} disabled={busy || !passphrase} onClick={() => void onUnlock(passphrase)}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <KeyRound className="h-3.5 w-3.5" aria-hidden />}
        Unlock vault
      </button>
      <p className="text-center text-[10px] text-ink-soft">Forgotten passphrases cannot be reset by the app or by support.</p>
    </div>
  );
}

function EntryDialog({
  open,
  entry,
  busy,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  entry?: VaultEntry;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (entry: VaultEntry) => Promise<void>;
}) {
  const [draft, setDraft] = useState<VaultEntry>(entry ?? newVaultEntry());
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = passwordStrength(draft.password);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Edit saved login" : "New saved login"}
      description="Stored only as encrypted ciphertext in your account."
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button
            type="button"
            className={primaryBtn}
            disabled={busy || !draft.title.trim()}
            onClick={() => {
              if (!draft.title.trim()) {
                setError("Give the entry a name.");
                return;
              }
              setError(null);
              void onSave({ ...draft, updatedAt: new Date().toISOString() });
            }}
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            Save entry
          </button>
        </>
      }
    >
      {error ? <InlineError>{error}</InlineError> : null}
      <Field label="Name">
        <input className={inputCls} value={draft.title} placeholder="Camu student portal" onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
      </Field>
      <Field label="Username or email">
        <input className={inputCls} value={draft.username} autoComplete="off" onChange={(event) => setDraft({ ...draft, username: event.target.value })} />
      </Field>
      <Field label="Password">
        <div className="flex gap-1.5">
          <input
            type={show ? "text" : "password"}
            className={inputCls}
            value={draft.password}
            autoComplete="new-password"
            onChange={(event) => setDraft({ ...draft, password: event.target.value })}
          />
          <button type="button" className={softBtn + " shrink-0"} aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((value) => !value)}>
            {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <button type="button" className={softBtn + " shrink-0"} onClick={() => setDraft({ ...draft, password: generatePassword(20) })}>
            <Wand2 className="h-3.5 w-3.5" aria-hidden /> Generate
          </button>
        </div>
      </Field>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((index) => (
            <span key={index} className={cn("h-1.5 flex-1 rounded-full", index < strength.score ? "bg-[#7aa34a]" : "bg-trim/20")} />
          ))}
        </div>
        <span className="text-[10px] font-semibold text-ink-soft">{strength.label}</span>
      </div>
      <Field label="Website or app">
        <input className={inputCls} value={draft.url} placeholder="https://…" onChange={(event) => setDraft({ ...draft, url: event.target.value })} />
      </Field>
      <Field label="Notes">
        <textarea className={inputCls} rows={2} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
      </Field>
      <Field label="Tags" hint="Comma separated, e.g. school, streaming.">
        <input
          className={tinyInputCls}
          value={draft.tags.join(", ")}
          onChange={(event) =>
            setDraft({ ...draft, tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 8) })
          }
        />
      </Field>
    </FormDialog>
  );
}

function ChangePassphrase({
  open,
  busy,
  onClose,
  onChange,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onChange: (passphrase: string) => Promise<void>;
}) {
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Change vault passphrase"
      description="Re-encrypts the whole vault with a new key. Other devices will need the new passphrase."
      footer={
        <>
          <button type="button" className={softBtn} onClick={onClose}>Cancel</button>
          <button
            type="button"
            className={primaryBtn}
            disabled={busy}
            onClick={() => {
              if (passphrase !== confirm) {
                setError("The passphrases do not match.");
                return;
              }
              const validation = validateVaultPassphrase(passphrase);
              if (validation) {
                setError(validation);
                return;
              }
              setError(null);
              void onChange(passphrase);
            }}
          >
            Change passphrase
          </button>
        </>
      }
    >
      <Field label="New vault passphrase">
        <input type="password" className={inputCls} value={passphrase} autoComplete="new-password" onChange={(event) => setPassphrase(event.target.value)} />
      </Field>
      <Field label="Confirm new passphrase">
        <input type="password" className={inputCls} value={confirm} autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
      </Field>
      {error ? <InlineError>{error}</InlineError> : null}
    </FormDialog>
  );
}
