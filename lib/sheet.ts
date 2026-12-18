import { createHash } from "node:crypto";
import {
  ensure,
  Invalid,
  socialProfile,
  type Database,
  type Profile,
} from "./rules.ts";

const columns = {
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
  key: string;
  row: number;
  email: string;
  name: string;
  slots: string;
  issue: string;
};
export type Candidate = {
  preview: Preview;
  profile?: Profile;
  photo?: string;
  board?: string;
};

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
export function parseSheet(
  [headers, ...rows]: string[][],
  db: Database,
  admin: string,
) {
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
  for (const key of [
    "email",
    "name",
    "nick",
    "major",
    "bio",
    "slots",
    "consent",
    "photo",
    "board",
  ] as const)
    ensure(
      index.has(key),
      "Missing column for " + (key === "board" ? "moodboard" : key) + ".",
    );
  const seen = new Set<string>();
  const results: Candidate[] = [];
  rows.forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    const get = (key: Field) => cells[index.get(key) ?? -1]?.trim() ?? "";
    const email = get("email").toLowerCase();
    const key = createHash("sha256")
      .update(JSON.stringify([headers, i, cells]))
      .digest("hex");
    const preview = {
      key,
      row: i + 2,
      email,
      name: get("name"),
      slots: get("slots"),
      issue: "",
    };
    const candidate: Candidate = { preview };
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
      ensure(
        email !== admin && !db.accounts[email],
        "Existing account. No changes.",
      );
      ensure(!seen.has(email), "Duplicate email.");
      ensure(/^setuju$/i.test(get("consent")), "Missing consent.");
      ensure(/^[12]$/.test(preview.slots), "Select 1 or 2 slots.");
      candidate.photo = fileId(get("photo"), "profile picture");
      candidate.board = fileId(get("board"), "moodboard");
      const contact = field("contact", 100) || field("lineId", 64);
      ensure(contact, "Missing PDKT contact.");
      candidate.profile = {
        id: crypto.randomUUID(),
        role: "vanguard",
        imported: "sheets",
        name: field("name", 80, true),
        nick: field("nick", 40, true),
        major: field("major", 80, true),
        faculty: field("faculty", 60),
        slots: Number(preview.slots),
        contact,
        lineId: field("lineId", 64),
        instagram: socialProfile("instagram", field("instagram", 500)),
        linkedin: socialProfile("linkedin", field("linkedin", 500)),
        tags: field("tags", 500),
        mbti: field("mbti", 40),
        traits: field("traits", 250),
        preference: field("preference", 1000),
        bio: field("bio", 1500, true),
      };
      seen.add(email);
    } catch (e) {
      if (!(e instanceof Invalid)) throw e;
      preview.issue = e.message;
    }
  });
  return results;
}

export function insertVanguard(db: Database, email: string, profile: Profile) {
  if (db.accounts[email]) return false;
  db.accounts[email] = profile.id;
  db.people.push(profile);
  return true;
}
