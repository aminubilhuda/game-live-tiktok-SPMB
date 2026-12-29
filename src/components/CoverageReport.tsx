"use client";
import { useEffect, useState } from "react";
import { StudioDialog } from "./StudioDialog";
import type { Lineup } from "@/lib/lineup";

export function CoverageReport({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<{
    shown: Lineup["seen"];
    pending: Pick<Lineup["seen"][number], "id" | "nickname" | "uniqueId">[];
  } | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch("/api/stage", { signal: abort.signal });
        if (!res.ok) throw Error();
        setRows(await res.json());
        setError(false);
      } catch {
        if (!abort.signal.aborted) setError(true);
      } finally {
        if (!abort.signal.aborted) timer = setTimeout(read, 2000);
      }
    }
    void read();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, []);
  const list = [
    ...(rows?.pending ?? []),
    ...(rows?.shown ?? []).slice().reverse(),
  ].filter((r) =>
    (r.nickname + " " + r.uniqueId).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <StudioDialog onClose={onClose}>
      <div className="desk flex max-h-[84dvh] max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <div className="row justify-between">
          <h2 id="studio-dialog-title">Riwayat tampil</h2>
          <button onClick={onClose}>Tutup</button>
        </div>
        <p>
          {rows
            ? rows.shown.length +
              " tampil · " +
              rows.pending.length +
              " menunggu"
            : "Memuat giliran…"}
        </p>
        <small>
          Per giliran pendaftaran sejak pemantauan aktif. Wajah harus masuk
          batas kamera selama minimal 0,65 detik. Komentar umum dan like tidak
          dihitung.
        </small>
        <input
          type="search"
          aria-label="Cari pendaftar"
          placeholder="Cari nama atau akun"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {error && <p>Server terputus. Mencoba kembali…</p>}
        <div className="overflow-y-auto">
          {rows && !list.length && <p>Tidak ada pendaftar yang cocok.</p>}
          {list.map((r) => (
            <div
              key={r.id}
              className="row justify-between border-b border-slate-700 py-2"
            >
              <div className="min-w-0 truncate">
                {r.nickname}
                <small className="block truncate">@{r.uniqueId}</small>
              </div>
              {"at" in r && typeof r.at === "number" ? (
                <span className="shrink-0 text-emerald-300">
                  Tampil · {new Date(r.at).toLocaleTimeString("id-ID")}
                </span>
              ) : (
                <span className="text-amber-300">Menunggu</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </StudioDialog>
  );
}
