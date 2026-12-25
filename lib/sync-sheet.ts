import { JWT } from "google-auth-library";
import { access } from "./storage";
import { ensure, Invalid } from "./rules";
import {
  parseSheet,
  responseValues,
  rosterEmails,
  saveAscendant,
  saveVanguard,
} from "./sheet";
import { convertImage } from "./image";

const sheetsByCohort = {
  vanguard: {
    id: "1KV-NSQnKAJwAdX8tNukWioNO0GRm6Cgb5gTh4ogVWGs",
    gid: 820049335,
  },
  ascendant: {
    id: "13i9FbyFqSCSwaP5nD1a7frpcdulJKNAxSTdemR6zJwc",
    gid: 523912367,
  },
};
export type Cohort = keyof typeof sheetsByCohort;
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
      "Invalid " + kind + ". Use JPG, PNG, WebP, HEIC or HEIF up to 32 MP.",
    );
  });
}

async function readResponses(
  headers: Record<string, string>,
  emailOnly = false,
  cohort: Cohort = "vanguard",
) {
  const source = sheetsByCohort[cohort];
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + source.id;
  async function readSheet(path: string) {
    const res = await fetch(base + path, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    ensure(
      res.ok,
      data.error?.details?.[0]?.reason === "SERVICE_DISABLED"
        ? "Enable Google Sheets API in the service account project."
        : "Cannot read Form Responses 1. Check Sheets API access and sharing.",
    );
    return data;
  }
  // Resolve the stable tab ID first. batchGetByDataFilter requires write scopes.
  const { sheets } = await readSheet(
    "?fields=sheets(properties(sheetId,title))",
  );
  const tab = sheets?.find(
    (s: { properties: { sheetId: number } }) =>
      s.properties.sheetId === source.gid,
  )?.properties.title;
  ensure(typeof tab === "string", "Response tab not found.");
  const prefix = "'" + tab.replaceAll("'", "''") + "'!";
  if (emailOnly) {
    // Form Responses 1 currently collects the verified email in column B.
    const column = await readSheet(
      "/values/" + encodeURIComponent(prefix + "B:B"),
    );
    if (column.values?.[0]?.[0] === "Email Address")
      return column.values as string[][];
  }
  const range = prefix + "A:ZZ";
  // Fetch raw date serials alongside formatted phone numbers in one snapshot.
  const grid = await readSheet(
    "?ranges=" +
      encodeURIComponent(range) +
      "&fields=sheets(data(rowData(values(formattedValue,effectiveValue(numberValue)))))",
  );
  return responseValues(grid.sheets?.[0]?.data?.[0]?.rowData ?? []);
}

// Coalesce bursts of sign-ins and cache only email addresses briefly.
let rosterRequest: Promise<Set<string>> | undefined;
let roster: { emails: Set<string>; expires: number } | undefined;
export async function isOnVanguardSheet(email: string) {
  const normalized = email.trim().toLowerCase();
  if (roster && Date.now() < roster.expires)
    return roster.emails.has(normalized);
  try {
    rosterRequest ??= authorize()
      .then((headers) => readResponses(headers, true))
      .then(rosterEmails)
      .then((emails) => {
        roster = { emails, expires: Date.now() + 10000 };
        return emails;
      })
      .finally(() => {
        rosterRequest = undefined;
      });
    return (await rosterRequest).has(normalized);
  } catch {
    throw new Invalid(
      "Could not verify your cohort. Please refresh or contact the organizers.",
    );
  }
}

export async function syncSheet(
  keys?: string[],
  updates: string[] = [],
  cohort: Cohort = "vanguard",
) {
  if (keys)
    ensure(
      keys.length > 0 && keys.length <= 4 && new Set(keys).size === keys.length,
    );
  const headers = await authorize();
  const ascendant = cohort === "ascendant";
  const [values, reserved] = await Promise.all([
    readResponses(headers, false, cohort),
    ascendant ? readResponses(headers, true).then(rosterEmails) : undefined,
  ]);
  if (reserved) {
    for (const email of [process.env.ADMIN_EMAIL, process.env.VANGUARD_EMAILS])
      email
        ?.toLowerCase()
        .split(/[\s,;]+/)
        .forEach((value) => reserved.add(value));
  }
  const rows = await access(false, (db) => parseSheet(values, db, reserved));
  if (!keys) return { rows: rows.map((r) => r.preview) };
  const prepared = await Promise.all(
    keys.map(async (key) => {
      const row = rows.find((r) => r.preview.key === key);
      if (!row?.profile || row.preview.issue)
        return {
          key,
          issue: row?.preview.issue || "Response changed. Preview again.",
        };
      if (!ascendant && row.preview.status === "unchanged")
        return { key, issue: "Unchanged" };
      const update = updates.includes(key);
      if (update !== (row.preview.action === "update"))
        return { key, issue: "Action changed. Preview again." };
      try {
        const photo =
          row.photo && (await driveImage(headers, row.photo, "photo"));
        const board =
          row.board && (await driveImage(headers, row.board, "board"));
        return {
          key,
          issue: "",
          row,
          update,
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
        try {
          if (ascendant) saveAscendant(db, item.row, item.update);
          else saveVanguard(db, item.row, item.update);
        } catch (e) {
          if (!(e instanceof Invalid)) throw e;
          return { key: item.key, issue: e.message };
        }
        for (const kind of ["photo", "board"] as const) {
          const bytes = item[kind];
          if (!bytes) continue;
          const id = crypto.randomUUID();
          images.set(id, bytes);
          item.profile[kind] = "/api/kajasep?image=" + id;
        }
        if (ascendant) db.lastAscendantImport = Date.now();
        else db.lastImport = Date.now();
        return { key: item.key, issue: item.update ? "Updated" : "Imported" };
      });
      return { results };
    },
    images,
  );
}
