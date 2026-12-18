import { JWT } from "google-auth-library";
import { access } from "./storage";
import { ensure, Invalid } from "./rules";
import { parseSheet, insertVanguard } from "./sheet";
import { convertImage } from "./image";

const sheetId = "1KV-NSQnKAJwAdX8tNukWioNO0GRm6Cgb5gTh4ogVWGs";
const maxBytes = 10 * 1024 * 1024;
async function authorize() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  ensure(
    email && key,
    "Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY on the server.",
  );
  const client = new JWT({
    email,
    key,
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets.readonly",
      "https://www.googleapis.com/auth/drive.readonly",
    ],
  });
  const token = await client.getAccessToken().catch(() => null);
  ensure(token?.token, "Check the Google service account credentials.");
  return { Authorization: "Bearer " + token.token };
}
async function driveImage(
  headers: Record<string, string>,
  id: string,
  kind: "photo" | "board",
) {
  const res = await fetch(
    "https://www.googleapis.com/drive/v3/files/" +
      id +
      "?alt=media&supportsAllDrives=true",
    { headers, cache: "no-store", signal: AbortSignal.timeout(15000) },
  );
  ensure(res.ok && res.body, "Check Drive access to the " + kind + ".");
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      ensure(size <= maxBytes, "The " + kind + " exceeds 10 MB.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return convertImage(Buffer.concat(chunks), kind).catch(() => {
    throw new Invalid(
      "Invalid " + kind + ". Use JPG, PNG or WebP up to 32 MP.",
    );
  });
}

export async function syncSheet(admin: string, keys?: string[]) {
  if (keys)
    ensure(
      keys.length > 0 && keys.length <= 4 && new Set(keys).size === keys.length,
    );
  const headers = await authorize();
  const res = await fetch(
    "https://sheets.googleapis.com/v4/spreadsheets/" +
      sheetId +
      "/values:batchGetByDataFilter",
    {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        dataFilters: [{ gridRange: { sheetId: 820049335 } }],
        valueRenderOption: "FORMATTED_VALUE",
      }),
    },
  );
  ensure(
    res.ok,
    "Cannot read Form Responses 1. Check Sheets API access and sharing.",
  );
  const values = (await res.json()).valueRanges?.[0]?.valueRange?.values;
  ensure(Array.isArray(values), "No responses found.");
  const rows = await access(false, (db) => parseSheet(values, db, admin));
  if (!keys) return { rows: rows.map((r) => r.preview) };
  const prepared = await Promise.all(
    keys.map(async (key) => {
      const row = rows.find((r) => r.preview.key === key);
      if (!row?.profile || !row.photo || !row.board)
        return {
          key,
          issue: row?.preview.issue || "Response changed. Preview again.",
        };
      try {
        const photo = await driveImage(headers, row.photo, "photo");
        const board = await driveImage(headers, row.board, "board");
        return {
          key,
          issue: "",
          email: row.preview.email,
          profile: row.profile,
          photo,
          board,
        };
      } catch (e) {
        return {
          key,
          issue:
            e instanceof Invalid
              ? e.message
              : "Drive download failed. Try again.",
        };
      }
    }),
  );
  const images = new Map<string, Buffer>();
  return access(
    true,
    (db) => {
      const results = prepared.map((item) => {
        if (!item.profile) return { key: item.key, issue: item.issue };
        if (!insertVanguard(db, item.email, item.profile))
          return { key: item.key, issue: "Existing account. No changes." };
        for (const kind of ["photo", "board"] as const) {
          const id = crypto.randomUUID();
          images.set(id, item[kind]);
          item.profile[kind] = "/api/kajasep?image=" + id;
        }
        db.lastImport = Date.now();
        return { key: item.key, issue: "Imported" };
      });
      return { results };
    },
    images,
  );
}
