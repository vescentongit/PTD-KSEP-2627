import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSheet, saveAscendant } from "../lib/sheet.ts";
import {
  canAccessPortal,
  canViewImage,
  portalIdentity,
  project,
} from "../lib/rules.ts";

const columns = [
  "Timestamp",
  "Email Address",
  "Nama Lengkap",
  "Nama Panggilan",
  "Fakultas",
  "Jurusan (Jika belum ada, tidak usah diisi)",
  "No-CaKsep",
  "Masukkan foto terbaik kalian!",
];
const row = [
  "45300",
  " Nara@Example.org ",
  "Nara A",
  "Nara",
  "Faculty",
  "",
  "001",
  "https://drive.google.com/open?id=pic",
];
const email = "nara@example.org";
const database = () => ({ accounts: {}, people: [], entries: [], open: true });
const preview = (db, ...rows) => parseSheet([columns, ...rows], db, new Set());

test("CSV imports without nicknames or photos keep later website edits on resync", () => {
  const db = database();
  const csvRow = [...row];
  csvRow[0] = csvRow[3] = csvRow[7] = "";
  const [first] = preview(db, csvRow);
  assert.equal(first.preview.issue, "");
  assert.equal(first.photo, undefined);
  saveAscendant(db, first, false);
  const person = db.people[0];
  person.nick = "Nara";
  person.photo = "/api/kajasep?image=personal";
  csvRow[5] = "Economics";
  const [updated] = preview(db, csvRow);
  saveAscendant(db, updated, true);
  assert.equal(db.people[0].nick, "Nara");
  assert.equal(db.people[0].photo, person.photo);
  assert.equal(db.people[0].major, "Economics");
});

test("a response alone cannot grant access or change roles", () => {
  const db = database();
  const [candidate] = preview(db, row);
  assert.equal(candidate.preview.issue, "");
  assert.equal(candidate.preview.email, email);
  assert.equal(candidate.photo, "pic");
  assert.equal(candidate.profile.major, "");
  assert.equal(candidate.profile.number, "001");
  assert.equal(canAccessPortal("ca", undefined, false), false);
  assert.equal(canAccessPortal("ca", { role: "ca" }, false), false);
  assert.equal(db.people.length, 0);
  saveAscendant(db, candidate, false);
  const me = db.people[0];
  assert.ok(canAccessPortal("ca", me, false));
  assert.equal(portalIdentity(me, "ca", false, me.id, "").me.role, "ca");
  assert.equal(portalIdentity(me, "ca", true, me.id, "").me.role, "vanguard");
  assert.equal(canAccessPortal("admin", undefined, false), true);
  assert.equal(
    canAccessPortal("ca", { role: "vanguard", imported: "sheets" }, false),
    true,
  );
});
test("reserved accounts and conflicting numbers cannot be imported", () => {
  const db = database();
  assert.ok(parseSheet([columns, row], db, new Set([email]))[0].preview.issue);
  const other = [...row];
  other[1] = "other@example.org";
  assert.ok(preview(db, row, other).every((r) => r.preview.issue));
  const [first] = preview(db, row);
  const [racing] = preview(db, other);
  saveAscendant(db, first, false);
  assert.throws(() => saveAscendant(db, racing, false));
  assert.ok(preview(db, other)[0].preview.issue);
  assert.equal(db.people.length, 1);
});
test("updates require explicit selection, preserve applications and use latest response", () => {
  const db = database();
  saveAscendant(db, preview(db, row)[0], false);
  const id = db.accounts[email];
  db.entries.push({ ca: id, mentor: "v", state: "accepted" });
  const newer = [...row];
  newer[0] = "45301";
  newer[2] = "New name";
  const [update, old] = preview(db, newer, row);
  assert.equal(old, undefined);
  assert.equal(update.preview.status, "updated");
  assert.equal(update.preview.action, "update");
  assert.throws(() => saveAscendant(db, update, false));
  saveAscendant(db, update, true);
  assert.equal(preview(db, newer)[0].preview.status, "unchanged");
  assert.equal(db.people[0].id, id);
  assert.equal(db.people[0].name, newer[2]);
  assert.equal(db.entries[0].ca, id);
  assert.equal(db.entries[0].state, "accepted");
  assert.throws(() => saveAscendant(db, update, true));
});
test("only the chosen Vanguard can see an active or accepted applicant profile", () => {
  const db = database();
  saveAscendant(db, preview(db, row)[0], false);
  const me = db.people[0];
  me.photo = "/api/kajasep?image=photo";
  const mentor = {
    id: "v",
    role: "vanguard",
    name: "V",
    board: "/api/kajasep?image=board",
  };
  db.people.push(mentor);
  db.entries.push({ ca: me.id, mentor: "v", state: "active" });
  assert.equal(canViewImage(db, "photo", me), true);
  const other = { ...mentor, id: "other" };
  assert.equal(canViewImage(db, "photo", other), false);
  assert.deepEqual(project(db, other, false).people, []);
  assert.equal(canViewImage(db, "board", me), true);
  for (const state of ["active", "accepted"]) {
    db.entries[0].state = state;
    assert.equal(canViewImage(db, "photo", mentor), true);
    const { id, name, role, nick, faculty, major, photo } = me;
    assert.deepEqual(project(db, mentor, false).people, [
      { id, name, role, nick, faculty, major, photo },
    ]);
  }
  for (const state of ["rejected", "cancelled", "timeout", "full"]) {
    db.entries[0].state = state;
    assert.equal(canViewImage(db, "photo", mentor), false);
    assert.deepEqual(project(db, mentor, false).people, [
      { id: me.id, name: me.name, role: "ca" },
    ]);
  }
});
