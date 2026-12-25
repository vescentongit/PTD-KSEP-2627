import test from "node:test";
import assert from "node:assert/strict";
import { isPortalAdmin, portalIdentity, project } from "../lib/rules.ts";

test("additional admin is bound to the verified account and keeps the primary admin", () => {
  const primary = "owner@example.org";
  const extra = "staff@example.org";
  const staff = { id: "a", role: "admin", name: "Staff" };
  const db = {
    accounts: { [extra]: "a", "student@example.org": "b" },
    people: [staff, { id: "b", role: "ca", name: "Staff" }],
    entries: [],
  };
  assert.equal(isPortalAdmin(db, primary, primary), true);
  assert.equal(isPortalAdmin(db, extra, primary), true);
  assert.equal(isPortalAdmin(db, "student@example.org", primary), false);
  assert.equal(isPortalAdmin(db, "unknown@example.org", primary), false);
  const { me } = portalIdentity(staff, "admin", false, "a", "Staff");
  const view = project(db, me, false);
  assert.equal(view.admin, true);
  assert.equal(view.cards.length, 0);
  staff.role = "ca";
  assert.equal(isPortalAdmin(db, extra, primary), false);
});
