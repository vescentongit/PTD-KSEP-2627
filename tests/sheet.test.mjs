import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSheet,
  responseValues,
  rosterEmails,
  saveVanguard,
} from "../lib/sheet.ts";
import { portalIdentity, change, rememberVanguardEdits } from "../lib/rules.ts";

const headers = [
  "Email Address",
  "Nama Lengkap",
  "Nama Panggilan",
  "Prodi (Tulis Lengkap)",
  "Deskripsi",
  "Kalian pengen jumlah Dejasep kalian berapa?",
  "Dengan mengisi formulir ini, saya menyatakan",
  "Masukkan foto terbaik kalian!",
  "Masukkan moodboard kalian",
  "ID Line",
  "Hobi (contoh)",
];
const row = [
  "NARA@example.org",
  "Nara A",
  "Nara",
  "Economics",
  "Hello",
  "2",
  "Setuju",
  "https://drive.google.com/open?id=photo",
  "https://drive.google.com/file/d/board/view",
  "line-id",
  "a".repeat(114),
];
const admin = "admin@example.org";
test("verified email grants Vanguard before import, without publishing a card", () => {
  const emails = rosterEmails([["Email Address"], ["  NARA@example.org "], []]);
  const listed = emails.has("nara@example.org");
  const { me, pendingImport } = portalIdentity(
    undefined,
    "ca",
    listed,
    "v",
    "Nara",
  );
  assert.equal(me.role, "vanguard");
  assert.equal(pendingImport, true);
  assert.equal(
    portalIdentity(
      undefined,
      "ca",
      emails.has("other@example.org"),
      "b",
      "Other",
    ).me.role,
    "ca",
  );
  assert.equal(
    portalIdentity(undefined, "admin", listed, "a", "Admin").me.role,
    "admin",
  );
  assert.throws(() => rosterEmails([["Email missing"]]));
  assert.throws(() =>
    change({ people: [me], entries: [], open: true }, me, "join", "v", 1),
  );
});
test("admin can correct an unused Ascendant profile while keeping its account ID", () => {
  const ca = { id: "a", role: "ca", number: "123", name: "Nara" };
  const db = {
    accounts: { "nara@example.org": "a" },
    people: [ca],
    entries: [],
  };
  assert.equal(
    portalIdentity(ca, "ca", true, ca.id, ca.name).me.role,
    "vanguard",
  );
  const [candidate] = parseSheet([headers, row], db);
  assert.equal(candidate.preview.convertsAscendant, true);
  db.entries.push({ ca: "a", state: "active" });
  assert.throws(() => saveVanguard(db, candidate, true));
  db.entries[0].state = "cancelled";
  saveVanguard(db, candidate, true);
  const { me, pendingImport } = portalIdentity(
    db.people[0],
    "ca",
    false,
    "a",
    "Nara",
  );
  assert.equal(me.role, "vanguard");
  assert.equal(me.id, "a");
  assert.equal(me.number, undefined);
  assert.equal(pendingImport, false);
});
test("only the newest response is eligible even if the sheet is sorted", () => {
  const db = { accounts: {}, people: [], entries: [] };
  const [a, b] = parseSheet(
    [
      ["Timestamp", ...headers],
      ["45500.2", ...row],
      ["45500.1", ...row],
    ],
    db,
  );
  assert.equal(a.preview.issue, "");
  assert.equal(a.photo, "photo");
  assert.equal(a.board, "board");
  assert.equal(a.profile.slots, 2);
  assert.equal(a.profile.tags.length, 114);
  assert.equal(b, undefined);
  const [invalid, extra] = parseSheet(
    [headers, row, [row[0].toLowerCase(), ""]],
    db,
  );
  assert.equal(extra, undefined);
  assert.equal(invalid.preview.row, 3);
  assert.ok(invalid.preview.issue);
  assert.equal(invalid.profile, undefined);
});
test("preview groups normalized emails and tracks sheet edits independently of website edits", () => {
  const db = { accounts: {}, people: [], entries: [] };
  const preview = (...rows) => parseSheet([headers, ...rows], db);
  const [first] = preview(row);
  assert.equal(first.preview.status, "new");
  saveVanguard(db, first, false);
  db.people[0].name = "Edited on website";
  assert.equal(preview(row)[0].preview.status, "unchanged");
  const changed = [...row];
  changed[0] = " nara@example.org ";
  changed[7] = "https://drive.google.com/open?id=photo2";
  const rows = preview(row, changed, [
    "different@example.org",
    ...row.slice(1),
  ]);
  assert.deepEqual(
    rows.map((r) => r.preview.status),
    ["updated", "new"],
  );
  saveVanguard(db, rows[0], true);
  assert.equal(preview(changed)[0].preview.status, "unchanged");
  delete db.sheetVersions;
  assert.equal(preview(changed)[0].preview.status, "updated");
  db.people[0].photo = "/api/kajasep?image=photo2";
  db.people[0].board = "/api/kajasep?image=board";
  assert.equal(preview(changed)[0].preview.status, "unchanged");
  changed[1] = "Another name";
  assert.equal(preview(changed)[0].preview.status, "updated");
});
test("only date serials replace formatted cells", () => {
  const data = responseValues([
    {
      values: [
        { formattedValue: "Timestamp" },
        { formattedValue: "No. Whatsapp" },
      ],
    },
    {
      values: [
        { formattedValue: "date", effectiveValue: { numberValue: 45500.2 } },
        { formattedValue: "0123", effectiveValue: { numberValue: 123 } },
      ],
    },
  ]);
  assert.deepEqual(data[1], ["45500.2", "0123"]);
});
test("update is opt-in, retains ID, absent columns and all application history", () => {
  const db = { accounts: {}, people: [], entries: [] };
  const preview = () => parseSheet([headers, row], db)[0];
  const first = preview();
  saveVanguard(db, first, false);
  const id = first.profile.id;
  db.people[0].name = "Website";
  db.people[0].linkedin = "https://www.linkedin.com/in/test/";
  db.entries.push(
    { mentor: id, state: "accepted" },
    { mentor: id, state: "active" },
  );
  const history = structuredClone(db.entries);
  const update = preview();
  assert.equal(update.preview.action, "update");
  assert.notEqual(update.preview.key, first.preview.key);
  assert.throws(() => saveVanguard(db, update, false));
  assert.equal(db.people[0].name, "Website");
  saveVanguard(db, update, true);
  assert.equal(db.people.length, 1);
  assert.equal(db.people[0].id, id);
  assert.equal(db.people[0].name, "Website");
  assert.ok(db.people[0].linkedin);
  assert.deepEqual(db.entries, history);
});
test("resubmission keeps website changes, cleared fields and uploads across saves", () => {
  const db = { accounts: {}, people: [], entries: [] };
  const preview = (cells) => parseSheet([headers, cells], db)[0];
  saveVanguard(db, preview(row), false);
  function edit(changes) {
    const next = { ...db.people[0], ...changes };
    rememberVanguardEdits(db, db.people[0], next);
    db.people[0] = next;
  }
  edit({ bio: "From web", tags: "", photo: "web-photo" });
  edit({ board: "web-board", slots: 1 });
  const changed = [...row];
  changed[1] = "New full name";
  changed[4] = "From Sheets";
  const update = preview(changed);
  assert.equal(update.preview.status, "updated");
  assert.equal(update.preview.slots, "1");
  assert.equal(update.photo, undefined);
  assert.equal(update.board, undefined);
  saveVanguard(db, update, true);
  const saved = db.people[0];
  assert.equal(saved.name, changed[1]);
  assert.equal(saved.bio, "From web");
  assert.equal(saved.tags, "");
  assert.equal(saved.slots, 1);
  assert.equal(saved.photo, "web-photo");
  assert.equal(saved.board, "web-board");
  assert.equal(preview(changed).preview.status, "unchanged");
});
test("stale updates, occupied slots and Ca-KSEP accounts are protected", () => {
  const db = { accounts: {}, people: [], entries: [] };
  saveVanguard(db, parseSheet([headers, row], db)[0], false);
  const id = db.people[0].id;
  const one = [...row];
  one[5] = "1";
  const preview = () => parseSheet([headers, one], db)[0];
  const stale = preview();
  db.people[0] = { ...db.people[0], name: "Just edited" };
  assert.notEqual(preview().preview.key, stale.preview.key);
  assert.throws(() => saveVanguard(db, stale, true), /changed/);
  const pending = preview();
  db.entries.push(
    { mentor: id, state: "accepted" },
    { mentor: id, state: "active" },
  );
  assert.throws(() => saveVanguard(db, pending, true), /slot/);
  assert.match(preview().preview.issue, /slot/);
  db.people[0].role = "ca";
  assert.match(preview().preview.issue, /not a Vanguard/);
});
test("admin email imports as a normal Vanguard without stored privileges", () => {
  const [result] = parseSheet([headers, [admin, ...row.slice(1)]], {
    accounts: {},
  });
  assert.equal(result.profile.role, "vanguard");
  assert.equal(result.profile.admin, undefined);
});
test("missing images, invalid slots and missing consent cannot be imported", () => {
  for (const [index, value] of [
    [8, ""],
    [7, "https://example.org/open?id=file"],
    [5, "1, 2"],
    [6, ""],
  ]) {
    const cells = [...row];
    cells[index] = value;
    const [result] = parseSheet([headers, cells], { accounts: {} });
    assert.ok(result.preview.issue);
    assert.equal(result.profile, undefined);
  }
});
test("column order is flexible and changes invalidate the preview", () => {
  const cells = [...row];
  cells[5] = "1";
  const [a, b] = [row, cells].map(
    (data) =>
      parseSheet([[...headers].reverse(), [...data].reverse()], {
        accounts: {},
      })[0],
  );
  assert.notEqual(a.preview.key, b.preview.key);
  assert.equal(b.profile.slots, 1);
});
