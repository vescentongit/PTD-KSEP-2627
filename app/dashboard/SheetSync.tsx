import { useState } from "react";
import { usePortal } from "@/components/portal";
import type { Preview } from "@/lib/sheet";
import type { Cohort } from "@/lib/sync-sheet";
import styles from "./SheetSync.module.css";

async function request(
  cohort: Cohort,
  keys?: string[],
  updates: string[] = [],
) {
  const form = new FormData();
  form.set("cohort", cohort);
  form.set("action", keys ? "sheet-import" : "sheet-preview");
  keys?.forEach((key) => form.append("key", key));
  updates.forEach((key) => form.append("update", key));
  const res = await fetch("/api/kajasep", { method: "POST", body: form });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Log in again to continue.");
  return result;
}

export function SheetSync({ cohort }: { cohort: Cohort }) {
  const { data, sync } = usePortal();
  const ascendant = cohort === "ascendant";
  const lastSync = ascendant ? data.lastAscendantImport : data.lastImport;
  const [rows, setRows] = useState<Preview[]>([]);
  const [selected, select] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const selectable = (r: Preview) => !r.issue && (ascendant || r.status !== "unchanged");
  const ready = rows.filter(selectable);
  const presets = [
    { label: "Select new", items: ready.filter((r) => r.status === "new") },
    {
      label: "Select updated",
      items: ready.filter((r) => r.status === "updated"),
    },
    ...(ascendant ? [{
      label: "Select new & updated",
      items: ready.filter((r) => r.status !== "unchanged"),
    }] : []),
    { label: "Select all", items: ready },
  ];
  const updates = ready
    .filter((r) => r.action === "update" && selected.includes(r.key))
    .map((r) => r.key);
  async function run(importing: boolean) {
    setPending(true);
    setMessage(
      importing ? "Syncing profiles and images…" : "Reading responses…",
    );
    try {
      if (!importing) {
        setRows([]);
        select([]);
        const { rows }: { rows: Preview[] } = await request(cohort);
        setRows(rows);
        setMessage(
          rows.length
            ? "Showing the latest response for each email. Check your selection before syncing."
            : "No responses yet.",
        );
      } else {
        let imported = 0,
          updated = 0;
        for (let i = 0; i < selected.length; i += 4) {
          const batch = selected.slice(i, i + 4);
          const { results }: { results: Pick<Preview, "key" | "issue">[] } =
            await request(
              cohort,
              batch,
              batch.filter((key) => updates.includes(key)),
            );
          setRows((prev) =>
            prev.map((row) => ({
              ...row,
              ...results.find((r) => r.key === row.key),
            })),
          );
          select((prev) =>
            prev.filter((key) => !results.some((r) => r.key === key)),
          );
          imported += results.filter((r) => r.issue === "Imported").length;
          updated += results.filter((r) => r.issue === "Updated").length;
          setMessage(
            "Processed " +
              (i + results.length) +
              " of " +
              selected.length +
              " profiles…",
          );
        }
        setMessage(
          `Imported ${imported} · Updated ${updated} · Skipped ${selected.length - imported - updated}`,
        );
      }
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Unable to sync. Preview again.",
      );
    } finally {
      if (importing) await sync();
      setPending(false);
    }
  }
  return (
    <section className={"panel " + styles.sync}>
      <h3>{ascendant ? "Ascendant" : "Vanguard"} · Google Sheets</h3>
      <small>
        {lastSync
          ? "Last sync · " +
            new Date(lastSync).toLocaleString("en-GB", {
              timeZone: "Asia/Jakarta",
            }) +
            " WIB"
          : "No profiles imported yet."}
      </small>
      <p>
        {ascendant
          ? "Importing grants portal access. Check each email and Ca-KSEP number first. Updates can replace website edits."
          : "Sync skips unchanged responses and keeps fields edited on the website."}
      </p>
      {data.demo ? (
        <p>Google Sheets is unavailable in demo mode.</p>
      ) : (
        <button
          className="outline"
          disabled={pending}
          onClick={() => run(false)}
        >
          Preview {ascendant ? "Ascendant" : "Vanguard"} responses
        </button>
      )}
      <div role="status">{message}</div>
      {rows.length > 0 && (
        <>
          {ready.length > 0 && (
            <div className={styles.selection}>
              {presets.map(({ label, items }) => (
                <button
                  key={label}
                  className="outline"
                  disabled={pending || !items.length}
                  onClick={() => select(items.map((item) => item.key))}
                >
                  {label} ({items.length})
                </button>
              ))}
              <button
                className="text"
                disabled={pending || !selected.length}
                onClick={() => select([])}
              >
                Clear selection
              </button>
            </div>
          )}
          <div className={styles.rows}>
            {rows.map((row, index) => (
              <label key={row.key}>
                <input
                  type="checkbox"
                  checked={selected.includes(row.key)}
                  disabled={pending || !selectable(row)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...selected, row.key]
                        : selected.filter((k) => k !== row.key),
                    )
                  }
                />
                <span>
                  <strong>
                    #{index + 1} · {row.name || "Unnamed"}
                  </strong>
                  <br />
                  {row.email}
                  <br />
                  <small>
                    {row.issue || (
                      <>
                        {row.convertsAscendant
                          ? "Change Ascendant to Vanguard"
                          : {
                              new: "New",
                              updated: "Updated",
                              unchanged: "Unchanged",
                            }[row.status]}
                        {" · "}
                        {ascendant
                          ? "Ca-KSEP " + row.number
                          : row.slots +
                            (row.slots === "1" ? " slot" : " slots")}
                      </>
                    )}
                  </small>
                </span>
              </label>
            ))}
          </div>
          {updates.length > 0 && (
            <small>
              Updating {updates.length} existing{" "}
              {updates.length === 1 ? "profile" : "profiles"}.
              Queues and decisions stay unchanged.
            </small>
          )}
          {ready.length > 0 && (
            <button
              className="primary"
              disabled={pending || !selected.length}
              onClick={() => run(true)}
            >
              {updates.length === 0
                ? "Import selected"
                : updates.length === selected.length
                  ? "Update selected"
                  : "Sync selected"}{" "}
              ({selected.length})
            </button>
          )}
        </>
      )}
    </section>
  );
}
