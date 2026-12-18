import test from "node:test";
import assert from "node:assert/strict";
import { parseSheet, insertVanguard } from "../lib/sheet.ts";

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
test("import preserves website edits and ignores duplicates", () => {
  const db = { accounts: {}, people: [] };
  const [a, b] = parseSheet([headers, row, row], db);
  assert.equal(a.preview.issue, "");
  assert.equal(a.photo, "photo");
  assert.equal(a.board, "board");
  assert.equal(a.profile.slots, 2);
  assert.equal(a.profile.tags.length, 114);
  assert.match(b.preview.issue, /Duplicate/);
  assert.ok(insertVanguard(db, a.preview.email, a.profile));
  db.people[0].name = "Edited";
  assert.equal(
    insertVanguard(db, a.preview.email, { ...a.profile, name: "Overwrite" }),
    false,
  );
  assert.match(
    parseSheet([headers, row], db)[0].preview.issue,
    /Existing/,
  );
  assert.equal(db.people[0].name, "Edited");
});
test("admin email imports as a normal Vanguard without stored privileges", () => {
  const [result] = parseSheet([headers, [admin, ...row.slice(1)]], {accounts:{}});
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
      parseSheet(
        [[...headers].reverse(), [...data].reverse()],
        { accounts: {} },
      )[0],
  );
  assert.notEqual(a.preview.key, b.preview.key);
  assert.equal(b.profile.slots, 1);
});
