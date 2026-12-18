import { useState } from "react";
import { usePortal } from "@/components/portal";
import type { Preview } from "@/lib/sheet";
import styles from "./SheetSync.module.css";

async function request(keys?: string[]) {
  const form = new FormData();
  form.set("action", keys ? "sheet-import" : "sheet-preview");
  keys?.forEach((key) => form.append("key", key));
  const res = await fetch("/api/kajasep", { method: "POST", body: form });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Log in again to continue.");
  return result;
}

export function SheetSync() {
  const { data, sync } = usePortal();
  const [rows, setRows] = useState<Preview[]>([]);
  const [selected, select] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const ready = rows.filter((r) => !r.issue);
  async function run(importing: boolean) {
    setPending(true);
    setMessage(
      importing ? "Importing profiles and images…" : "Reading responses…",
    );
    try {
      if (!importing) {
        setRows([]);
        select([]);
        const { rows }: { rows: Preview[] } = await request();
        setRows(rows);
        setMessage(
          rows.length
            ? "Review each email before granting Vanguard access. Images are checked during import."
            : "No responses yet.",
        );
      } else {
        let count = 0;
        for (let i = 0; i < selected.length; i += 4) {
          const { results }: { results: Pick<Preview, "key" | "issue">[] } =
            await request(selected.slice(i, i + 4));
          setRows((prev) =>
            prev.map((row) => ({
              ...row,
              ...results.find((r) => r.key === row.key),
            })),
          );
          select((prev) =>
            prev.filter((key) => !results.some((r) => r.key === key)),
          );
          count += results.filter((r) => r.issue === "Imported").length;
          setMessage(
            "Processed " +
              (i + results.length) +
              " of " +
              selected.length +
              " profiles…",
          );
        }
        setMessage(
          "Imported " +
            count +
            " of " +
            selected.length +
            ". Review skipped rows below.",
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
      <h3>Vanguard · Google Sheets</h3>
      <small>
        {data.lastImport
          ? "Last import · " +
            new Date(data.lastImport).toLocaleString("en-GB", {
              timeZone: "Asia/Jakarta",
            }) +
            " WIB"
          : "No profiles imported yet."}
      </small>
      <p>
        Only new profiles are added. Existing accounts and website edits stay
        unchanged.
      </p>
      {data.demo ? (
        <p>Google Sheets is unavailable in demo mode.</p>
      ) : (
        <button
          className="outline"
          disabled={pending}
          onClick={() => run(false)}
        >
          Preview from Google Sheets
        </button>
      )}
      <div role="status">{message}</div>
      {rows.length > 0 && (
        <>
          {ready.length > 0 && (
            <label>
              <input
                type="checkbox"
                disabled={pending}
                checked={selected.length === ready.length}
                onChange={(e) =>
                  select(e.target.checked ? ready.map((r) => r.key) : [])
                }
              />
              Select all eligible profiles ({ready.length})
            </label>
          )}
          <div className={styles.rows}>
            {rows.map((row) => (
              <label key={row.key}>
                <input
                  type="checkbox"
                  checked={selected.includes(row.key)}
                  disabled={pending || !!row.issue}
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
                    #{row.row} · {row.name || "Unnamed"}
                  </strong>
                  <br />
                  {row.email}
                  <br />
                  <small>
                    {row.issue ||
                      row.slots + (row.slots === "1" ? " slot" : " slots")}
                  </small>
                </span>
              </label>
            ))}
          </div>
          {ready.length > 0 && (
            <button
              className="primary"
              disabled={pending || !selected.length}
              onClick={() => run(true)}
            >
              Import selected ({selected.length})
            </button>
          )}
        </>
      )}
    </section>
  );
}
