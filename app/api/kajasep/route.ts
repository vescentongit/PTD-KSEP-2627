import { NextRequest, NextResponse } from "next/server";
import { auth, ready, demo, authOrigin } from "@/lib/auth";
import { access, picture } from "@/lib/storage";
import {
  change,
  ensure,
  Invalid,
  project,
  portalIdentity,
  socialProfile,
  type Profile,
  type Role,
  checkSlots,
} from "@/lib/rules";
import { convertImage } from "@/lib/image";
import { isOnVanguardSheet, syncSheet } from "@/lib/sync-sheet";
const demos = ["ca", "ca2", "v0", "admin"];
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: NextRequest) {
  const write = req.method === "POST";
  if (write)
    ensure(
      req.headers.get("origin") ===
        (demo ? req.nextUrl.origin : authOrigin),
      "Invalid request origin.",
    );
  const form = write ? await req.formData() : new FormData();
  const field = (k: string, max = 100, required = false) => {
    const v = String(form.get(k) ?? "").trim();
    ensure(
      v.length <= max && (!required || v),
      "Check the value for " + k + ".",
    );
    return v;
  };
  const action = field("action");
  if (demo && action === "demo") {
    const key = field("key");
    ensure(!key || demos.includes(key));
    const res = json({ ok: true });
    res.cookies.set("demo", key, {
      sameSite: "strict",
      httpOnly: true,
      path: "/",
    });
    return res;
  }
  const key = req.cookies.get("demo")?.value;
  const session = await auth?.api.getSession({ headers: req.headers });
  const email =
    demo && key && demos.includes(key)
      ? key + "@demo.invalid"
      : session?.user.emailVerified
        ? session.user.email.trim().toLowerCase()
        : null;
  if (!email) return json({
    ready, demo,
    loginOrigin: ready ? authOrigin : undefined,
  }, write ? 401 : 200);
  const img = req.nextUrl.searchParams.get("image");
  if (!write && img) {
    const b = await picture(img);
    return b
      ? new Response(b, {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "private, max-age=3600",
          },
        })
      : new Response(null, { status: 404 });
  }
  const configuredRole: Role =
    email ===
    (demo
      ? "admin@demo.invalid"
      : process.env.ADMIN_EMAIL?.trim().toLowerCase())
      ? "admin"
      : (demo
            ? ["v0@demo.invalid"]
            : (process.env.VANGUARD_EMAILS || "").toLowerCase().split(/[\s,;]+/)
          ).includes(email)
        ? "vanguard"
        : "ca";
  const admin = configuredRole === "admin";
  if (action === "sheet-preview" || action === "sheet-import") {
    ensure(!demo && admin);
    return json(
      await syncSheet(
        action === "sheet-import" ? form.getAll("key").map(String) : undefined,
        form.getAll("update").map(String),
      ),
    );
  }
  const storedVanguard = !demo && configuredRole !== "vanguard" &&
    await access(false, db => db.people.some(
      p => p.id === db.accounts[email] && p.role === "vanguard" && (admin || p.imported === "sheets"),
    ));
  const listed = !demo && configuredRole === "ca" && !storedVanguard &&
    await isOnVanguardSheet(email);
  const images = new Map<string, Buffer>();
  const uploads: Partial<Profile> = {};
  if (action === "save" && (configuredRole === "vanguard" || storedVanguard))
    for (const k of ["board", "photo"] as const) {
      const file = form.get(k);
      if (file instanceof File && file.size) {
        ensure(
          file.size <= 3 * 1024 * 1024 &&
            ["image/jpeg", "image/png", "image/webp"].includes(file.type),
          "Upload a JPG, PNG, or WebP file up to 3 MB.",
        );
        const id = crypto.randomUUID();
        try {
          images.set(
            id,
            await convertImage(Buffer.from(await file.arrayBuffer()), k),
          );
        } catch {
          throw new Invalid(
            "Could not read the image. Please choose another file.",
          );
        }
        uploads[k] = "/api/kajasep?image=" + id;
      }
    }
  return json(
    await access(
      write,
      (db) => {
        const id = db.accounts[email] ?? crypto.randomUUID();
        const existing = db.people.find((p) => p.id === id);
        const identity = portalIdentity(existing, configuredRole, listed, id, session?.user.name ?? "");
        let me = identity.me;
        const role = me.role;
        if (identity.pendingImport) {
          ensure(!write, "Your Vanguard profile is awaiting import. Refresh after the admin syncs it.");
          return { ...project(db, me, demo, admin), pendingImport: true };
        }
        if (action === "save") {
          ensure(role !== "admin");
          const name = field("name", 80, true),
            major = field("major", 80, role === "vanguard");
          if (role === "ca") {
            const number = field("number", 30, true).toUpperCase();
            ensure(
              !db.people.some((p) => p.id !== id && p.number === number),
              "This Ca-KSEP number is already in use.",
            );
            me = {
              id,
              name,
              major,
              role,
              number,
              faculty: field("faculty", 60, true),
            };
          } else {
            const slots = Number(field("slots"));
            checkSlots(db, me, slots);
            me = {
              ...me,
              ...uploads,
              name,
              major,
              slots,
              nick: field("nick", 40, true),
              contact: field("contact", 100, true),
              lineId: field("lineId", 64),
              instagram: socialProfile("instagram", field("instagram", 500)),
              linkedin: socialProfile("linkedin", field("linkedin", 500)),
              tags: field("tags", 500),
              faculty: field("faculty", 60),
              mbti: field("mbti", 40),
              traits: field("traits", 250),
              preference: field("preference", 1000),
              bio: field("bio", 1500, true),
            };
            ensure(me.board, "Upload your moodboard first.");
          }
          db.accounts[email] = id;
          db.people = db.people.filter((p) => p.id !== id).concat(me);
        } else if (write) change(db, me, action, field("id"), Date.now(), admin);
        return project(db, me, demo, admin);
      },
      images,
    ),
  );
}
async function route(req: NextRequest) {
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof Invalid) return json({ error: e.message }, 400);
    console.error(
      "Kajasep request failed",
      e instanceof Error ? e.name : "Error",
    );
    return json({ error: "Could not load the data. Please try again." }, 500);
  }
}
export { route as GET, route as POST };
