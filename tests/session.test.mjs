import test from "node:test";
import assert from "node:assert/strict";
import { sessionDeadline, sessionPolicy } from "../lib/session.ts";

test("activity cannot extend a session beyond 24 hours from Google login", () => {
  assert.equal(sessionPolicy.disableSessionRefresh, true);
  assert.equal(sessionPolicy.expiresIn, 86400);
  const createdAt = new Date("2026-12-22T09:00:00Z");
  const expiresAt = new Date("2026-12-29T09:00:00Z");
  const updatedAt = new Date("2026-12-23T08:59:59Z");
  assert.equal(sessionDeadline({ createdAt, expiresAt, updatedAt }),
    Date.parse("2026-12-23T09:00:00Z"));
  assert.equal(sessionDeadline({ createdAt, expiresAt: updatedAt }), updatedAt.getTime());
});
