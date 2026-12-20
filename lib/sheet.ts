import { createHash } from "node:crypto";
import {
  ensure,
  checkSlots,
  Invalid,
  socialProfile,
  type Database,
  type Profile,
} from "./rules.ts";

const columns = {
  number: /^(no\.?|nomor)[\s-]*ca[\s-]*ksep\b/,
  timestamp: /^(timestamp|stempel waktu|cap waktu)$/,
  email: /^(email address|alamat email|email)$/,
  name: /^nama lengkap/,
  nick: /^nama panggilan/,
  faculty: /^fakultas/,
  major: /^(prodi|jurusan)/,
  instagram: /^instagram/,
  linkedin: /^linkedin/,
  lineId: /^id line/,
  contact: /^no\.? whatsapp/,
  mbti: /^mbti/,
  tags: /^hobi/,
  traits: /^3 kata/,
  preference: /^preferensi dejasep/,
  bio: /^deskripsi/,
  slots: /jumlah dejasep/,
  consent: /^dengan mengisi formulir ini/,
  photo: /^(masukkan foto|foto profil)/,
  board: /mood\s*board/,
};
type Field = keyof typeof columns;
export type Preview = {
  status: "new" | "updated" | "unchanged";
  number?: string;
  convertsAscendant?: boolean;
  action: "import" | "update";
  key: string;
  row: number;
  email: string;
  name: string;
  slots: string;
  issue: string;
};
export type Candidate = {
  version: string;
  preview: Preview;
  previous?: Profile;
  profile?: Profile;
  photo?: string;
  board?: string;
};

type Cell = {
  formattedValue?: string;
  effectiveValue?: { numberValue?: number };
};
export function responseValues(grid: { values?: Cell[] }[]) {
  const timestamp = grid[0]?.values?.findIndex((cell) =>
    columns.timestamp.test(cell.formattedValue?.trim().toLowerCase() ?? ""),
  );
  return grid.map(({ values }, i) =>
    (values ?? []).map((cell, j) =>
      i && j === timestamp
        ? String(cell.effectiveValue?.numberValue ?? "")
        : (cell.formattedValue ?? ""),
    ),
  );
}

function fileId(value: string, label: string) {
  const url = URL.canParse(value) ? new URL(value) : null;
  const id =
    url?.searchParams.get("id") ??
    url?.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1];
  ensure(
    url?.origin === "https://drive.google.com" &&
      !/[\s,]/.test(value) &&
      id &&
      /^[\w-]+$/.test(id),
    "Provide one Google Drive file for " + label + ".",
  );
  return id;
}
export function rosterEmails([headers, ...rows]: string[][]) {
  const matches = headers?.flatMap((title, i) =>
    columns.email.test(title.trim().toLowerCase().replace(/\s+/g, " "))
      ? [i]
      : [],
  );
  ensure(matches?.length === 1, "Check the email column in Form Responses 1.");
  return new Set(
    rows.map((row) => row[matches[0]]?.trim().toLowerCase()).filter(Boolean),
  );
}

function canConvert(db: Database, previous: Profile) {
  return (
    previous.role === "ca" &&
    !db.entries.some(
      (e) =>
        (e.ca === previous.id || e.mentor === previous.id) &&
        (e.state === "active" || e.state === "accepted"),
    )
  );
}

export function parseSheet(
  [headers, ...rows]: string[][],
  db: Database,
  reservedEmails?: ReadonlySet<string>,
) {
  const ascendant = reservedEmails !== undefined;
  ensure(headers?.length, "The response tab is empty.");
  const index = new Map<Field, number>();
  for (const key of Object.keys(columns) as Field[]) {
    headers.forEach((title, i) => {
      if (columns[key].test(title.trim().toLowerCase().replace(/\s+/g, " "))) {
        ensure(!index.has(key), "Ambiguous column for " + key + ".");
        index.set(key, i);
      }
    });
  }
  const required: Field[] = ascendant
    ? ["email", "name", "faculty", "number"]
    : [
        "email",
        "name",
        "nick",
        "major",
        "bio",
        "slots",
        "consent",
        "photo",
        "board",
      ];
  for (const key of required)
    ensure(
      index.has(key),
      "Missing column for " + (key === "board" ? "moodboard" : key) + ".",
    );
  // Google Sheets date serials sort independently of the spreadsheet locale.
  const latest = new Map<string, { row: number; time: number }>();
  rows.forEach((cells, i) => {
    const email = cells[index.get("email")!]?.trim().toLowerCase();
    if (!email) return;
    const time = Number(cells[index.get("timestamp") ?? -1]) || 0;
    if (time >= (latest.get(email)?.time ?? 0))
      latest.set(email, { row: i + 2, time });
  });
  const people = new Map(db.people?.map((p) => [p.id, p]));
  const numbers = new Map<string, number>();
  if (ascendant) {
    for (const { row } of latest.values()) {
      const number = rows[row - 2][index.get("number")!]?.trim().toUpperCase();
      if (number) numbers.set(number, (numbers.get(number) ?? 0) + 1);
    }
  }
  const results: Candidate[] = [];
  rows.forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    const get = (key: Field) => cells[index.get(key) ?? -1]?.trim() ?? "";
    const email = get("email").toLowerCase();
    if (email && latest.get(email)?.row !== i + 2) return;
    const id = db.accounts[email];
    const previous = people.get(id);
    const lastVersion = db.sheetVersions?.[id];
    const edits = !ascendant && previous?.role === "vanguard"
      ? db.vanguardEdits?.[id] ?? []
      : [];
    // Use mapped column names, so reordering rows or columns doesn't mark an edit.
    const version = createHash("sha256")
      .update(
        JSON.stringify([
          ascendant,
          [...index.keys()]
            .sort()
            .map((k) => [k, k === "email" ? email : get(k)]),
        ]),
      )
      .digest("hex");
    const key = createHash("sha256")
      .update(
        JSON.stringify([
          ascendant,
          headers,
          i,
          cells,
          id,
          previous,
          lastVersion,
          edits,
        ]),
      )
      .digest("hex");
    const preview: Preview = {
      status: !id ? "new" : lastVersion === version ? "unchanged" : "updated",
      number: ascendant ? get("number").toUpperCase() : undefined,
      convertsAscendant: !ascendant && previous?.role === "ca",
      action: id ? "update" : "import",
      key,
      row: i + 2,
      email,
      name: get("name"),
      slots: get("slots"),
      issue: "",
    };
    const candidate: Candidate = { preview, previous, version };
    results.push(candidate);
    function field(k: Field, max: number, required = false) {
      const value = get(k);
      ensure(!required || value, "Missing " + k + ".");
      ensure(value.length <= max, k + " exceeds " + max + " characters.");
      return value;
    }
    try {
      ensure(
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254,
        "Invalid email.",
      );
      if (reservedEmails) {
        ensure(
          !reservedEmails.has(email) && (!id || previous?.role === "ca"),
          "This email belongs to an admin or Vanguard.",
        );
        const number = field("number", 30, true).toUpperCase();
        ensure(
          numbers.get(number) === 1,
          "Duplicate Ca-KSEP number in Sheets.",
        );
        checkNumber(db, number, id);
        if (get("photo"))
          candidate.photo = fileId(get("photo"), "profile picture");
        candidate.profile = {
          id: id ?? crypto.randomUUID(),
          role: "ca",
          imported: "ascendant",
          name: field("name", 80, true),
          nick: field("nick", 40) || previous?.nick,
          faculty: field("faculty", 60, true),
          major: field("major", 80),
          number,
          photo: previous?.photo,
        };
        return;
      }
      ensure(
        !id ||
          previous?.role === "vanguard" ||
          (previous && canConvert(db, previous)),
        "Existing account is not a Vanguard. Resolve any active or accepted PDKT first.",
      );
      ensure(/^setuju$/i.test(get("consent")), "Missing consent.");
      ensure(/^[12]$/.test(preview.slots), "Select 1 or 2 slots.");
      if (edits.includes("slots")) preview.slots = String(previous?.slots);
      if (previous) checkSlots(db, previous, Number(preview.slots));
      if (!edits.includes("photo")) candidate.photo = fileId(get("photo"), "profile picture");
      if (!edits.includes("board")) candidate.board = fileId(get("board"), "moodboard");
      const contact = field("contact", 100) || field("lineId", 64);
      ensure(contact, "Missing PDKT contact.");
      candidate.profile = {
        ...(previous?.role === "vanguard" ? previous : {}),
        id: id ?? crypto.randomUUID(),
        role: "vanguard",
        imported: previous?.role === "vanguard" ? previous.imported : "sheets",
        name: field("name", 80, true),
        nick: field("nick", 40, true),
        major: field("major", 80, true),
        faculty: field("faculty", 60),
        slots: Number(preview.slots),
        contact,
        lineId: field("lineId", 64),
        instagram: socialProfile("instagram", field("instagram", 500)),
        linkedin: index.has("linkedin")
          ? socialProfile("linkedin", field("linkedin", 500))
          : previous?.linkedin,
        tags: field("tags", 500),
        mbti: field("mbti", 40),
        traits: field("traits", 250),
        preference: field("preference", 1000),
        bio: field("bio", 1500, true),
      };
      if (previous?.role === "vanguard") {
        // Retain website-only fields if the Form has no corresponding column.
        for (const k of [
          "faculty",
          "lineId",
          "instagram",
          "tags",
          "mbti",
          "traits",
          "preference",
        ] as const)
          if (!index.has(k)) candidate.profile[k] = previous[k];
        for (const key of edits)
          Object.assign(candidate.profile, { [key]: previous[key] });
        ensure(candidate.profile.contact || candidate.profile.lineId, "Missing PDKT contact.");
      }
    } catch (e) {
      if (!(e instanceof Invalid)) throw e;
      preview.issue = e.message;
    } finally {
      // Older imports have no saved response fingerprint or Drive file IDs.
      if (!lastVersion && previous && candidate.profile) {
        const profile = candidate.profile;
        const same = (Object.keys(profile) as (keyof Profile)[]).every(
          (k) =>
            k === "photo" ||
            k === "board" ||
            (profile[k] ?? "") === (previous[k] ?? ""),
        );
        if (
          same &&
          (!candidate.photo || previous.photo) &&
          (!candidate.board || previous.board)
        )
          preview.status = "unchanged";
      }
    }
  });
  return results;
}

function recordVersion(db: Database, id: string, row: Candidate) {
  db.sheetVersions ??= {};
  db.sheetVersions[id] = row.version;
}

function checkNumber(db: Database, number: string, id?: string) {
  ensure(
    !db.people.some(
      (p) => p.id !== id && p.number?.trim().toUpperCase() === number,
    ),
    "Ca-KSEP number is already assigned to another account.",
  );
}

export function saveAscendant(db: Database, row: Candidate, update: boolean) {
  const {
    profile,
    previous,
    preview: { email },
  } = row;
  ensure(
    profile?.role === "ca" &&
      profile.imported === "ascendant" &&
      profile.number,
  );
  const id = db.accounts[email];
  const stale = "Profile changed. Preview again.";
  checkNumber(db, profile.number, id);
  if (!update) {
    ensure(!id && !previous, stale);
    db.accounts[email] = profile.id;
    db.people.push(profile);
    recordVersion(db, profile.id, row);
    return;
  }
  const index = db.people.findIndex((p) => p.id === id);
  ensure(
    previous?.role === "ca" &&
      id === profile.id &&
      index >= 0 &&
      JSON.stringify(db.people[index]) === JSON.stringify(previous),
    stale,
  );
  db.people[index] = profile;
  recordVersion(db, profile.id, row);
}

export function saveVanguard(db: Database, row: Candidate, update: boolean) {
  const {
    profile,
    previous,
    preview: { email },
  } = row;
  ensure(profile && profile.role === "vanguard");
  const id = db.accounts[email];
  const stale = "Profile changed. Preview again.";
  if (!update) {
    ensure(!id && !previous, stale);
    db.accounts[email] = profile.id;
    db.people.push(profile);
    recordVersion(db, profile.id, row);
    return;
  }
  const index = db.people.findIndex((person) => person.id === id);
  ensure(
    previous &&
      id === profile.id &&
      db.people[index] &&
      (db.people[index].role === "vanguard" ||
        canConvert(db, db.people[index])) &&
      JSON.stringify(db.people[index]) === JSON.stringify(previous),
    stale,
  );
  checkSlots(db, db.people[index], profile.slots!);
  if (row.preview.status === "unchanged") return;
  db.people[index] = profile;
  recordVersion(db, profile.id, row);
}
