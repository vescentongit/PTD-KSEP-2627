import { test } from "node:test";
import assert from "node:assert/strict";
import {
  change,
  stats,
  project,
  deadline,
  wait,
  Invalid,
} from "../lib/rules.ts";
const start = Date.parse("2027-01-01T00:00:00+07:00");
const v = {
  id: "v",
  role: "vanguard",
  name: "V",
  slots: 1,
  contact: "private",
};
const w = { ...v, id: "w", slots: 2 };
const admin = { id: "admin", role: "admin" };
const [a, b, c, d] = "abcd"
  .split("")
  .map((id) => ({ id, name: id, role: "ca", number: id }));
function setup() {
  const db = {
    people: [v, w, a, b, c, d],
    entries: [],
    accounts: {},
    open: true,
  };
  function act(p, action, id, delta = 0) {
    change(db, p, action, id, start + delta);
    return db.entries.at(-1)?.id;
  }
  return { db, act };
}
test("one active queue and cancel before meeting only", () => {
  const { act } = setup(),
    id = act(a, "join", "v");
  assert.throws(() => act(a, "join", "w"), Invalid);
  assert.throws(() => act(b, "cancel", id), Invalid);
  act(a, "cancel", id);
  const next = act(a, "join", "w");
  act(w, "meet", next);
  assert.throws(() => act(a, "cancel", next), Invalid);
});
test("two slots allow three simultaneous applications and only one rejection", () => {
  const { act, db } = setup(),
    one = act(a, "join", "w"),
    two = act(b, "join", "w");
  act(c, "join", "w");
  assert.throws(() => act(d, "join", "w"), Invalid);
  assert.throws(() => act(w, "reject", one), Invalid);
  act(w, "meet", one);
  act(w, "reject", one);
  act(w, "meet", two);
  assert.throws(() => act(w, "reject", two), Invalid);
  act(w, "accept", two);
  assert.equal(stats(db, w).remaining, 1);
  assert.equal(stats(db, w).available, false);
  act(a, "join", "v");
});
test("no-contact exit after 72h does not count as rejection", () => {
  const { act, db } = setup(),
    one = act(a, "join", "v"),
    two = act(b, "join", "v");
  assert.throws(() => act(c, "join", "v"), Invalid);
  assert.throws(() => act(v, "timeout", one, wait - 1), Invalid);
  act(v, "contact", two);
  assert.throws(() => act(v, "timeout", two, wait), Invalid);
  act(v, "timeout", one, wait);
  assert.equal(stats(db, v).rejected, false);
  act(v, "meet", two, wait);
  act(v, "reject", two, wait);
});
test("final acceptance releases others and blocks repeat applications", () => {
  const { act, db } = setup(),
    id = act(a, "join", "v");
  act(b, "join", "v");
  assert.throws(() => act(v, "accept", id), Invalid);
  act(v, "meet", id);
  act(v, "accept", id);
  assert.equal(db.entries[1].state, "full");
  assert.throws(() => act(a, "join", "w"), Invalid);
  act(b, "join", "w");
});
test("only owner can decide, only applicants see contact, applicant number stays private", () => {
  const { act, db } = setup(),
    id = act(a, "join", "v");
  assert.throws(() => act(w, "meet", id), Invalid);
  assert.throws(() => act(v, "join", "w"), Invalid);
  assert.equal(project(db, a, false).cards[0].contact, v.contact);
  assert.equal(project(db, b, false).cards[0].contact, undefined);
  assert.equal(project(db, v, false).people[0].number, undefined);
  assert.equal(project(db, w, false).entries.length, 0);
});
test("admin Vanguard sees all applications but decides only their own", () => {
  const { db, act } = setup();
  const own = act(a, "join", "v");
  const other = act(b, "join", "w");
  const view = project(db, v, false, true);
  assert.equal(view.admin, true);
  assert.equal(view.entries.length, 2);
  assert.equal(project(db, v, false).entries.length, 1);
  assert.throws(() => change(db, v, "meet", other, start, true), Invalid);
  change(db, v, "meet", own, start, true);
  change(db, v, "accept", own, start, true);
  assert.equal(db.entries[0].state, "accepted");
  change(db, v, "toggle", "", start, true);
  assert.equal(db.open, false);
  assert.throws(() => act(v, "toggle"), Invalid);
});
test("admin switch and WIB cutoff", () => {
  const { act } = setup();
  assert.throws(() => act(a, "toggle"), Invalid);
  act(admin, "toggle");
  assert.throws(() => act(a, "join", "v"), Invalid);
  act(admin, "toggle");
  assert.throws(() => act(a, "join", "v", deadline - start), Invalid);
  act(a, "join", "v", deadline - start - 1);
});
