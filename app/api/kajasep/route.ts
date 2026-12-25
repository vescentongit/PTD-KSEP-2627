import { NextRequest, NextResponse } from "next/server";
import { auth, ready, demo, authOrigin } from "@/lib/auth";
import { sessionDeadline } from "@/lib/session";
import { access, readSnapshot } from "@/lib/storage";
import {
  change,
  canAccessPortal,
  isPortalAdmin,
  canViewImage,
  ensure,
  Invalid,
  project,
  portalIdentity,
  rememberVanguardEdits,
  socialProfile,
  type Database,
  type Profile,
  type Role,
  checkSlots,
} from "@/lib/rules";
import { convertImage } from "@/lib/image";
import { maxImageBytes } from "@/lib/profile-upload";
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
  const expiresAt = session ? sessionDeadline(session.session) : 0;
  const email =
    demo && key && demos.includes(key)
      ? key + "@demo.invalid"
      : session?.user.emailVerified && expiresAt > Date.now()
        ? session.user.email.trim().toLowerCase()
        : null;
  if (!email) return json({
    ready, demo,
    loginOrigin: ready ? authOrigin : undefined,
  }, write ? 401 : 200);
  const img = write ? undefined : req.nextUrl.searchParams.get("image") || undefined;
  const { db: snapshot, content } = await readSnapshot(img);
  const admin = demo
    ? email === "admin@demo.invalid"
    : isPortalAdmin(snapshot, email, process.env.ADMIN_EMAIL);
  const configuredRole: Role = admin
      ? "admin"
      : (demo
            ? ["v0@demo.invalid"]
            : (process.env.VANGUARD_EMAILS || "").toLowerCase().split(/[\s,;]+/)
          ).includes(email)
        ? "vanguard"
        : "ca";
  if (action === "sheet-preview" || action === "sheet-import") {
    ensure(!demo && admin);
    const cohort = field("cohort") || "vanguard";
    ensure(cohort === "ascendant" || cohort === "vanguard");
    return json(
      await syncSheet(
        action === "sheet-import" ? form.getAll("key").map(String) : undefined,
        form.getAll("update").map(String),
        cohort,
      ),
    );
  }
  const viewer = snapshot.people.find(p => p.id === snapshot.accounts[email]);
  const storedVanguard = viewer?.role === "vanguard" && (admin || viewer.imported === "sheets");
  const approved = demo || canAccessPortal(configuredRole, viewer, false);
  const listed = !demo && configuredRole === "ca" && !storedVanguard &&
    (!img || !approved) && await isOnVanguardSheet(email);
  if (!approved && !listed) return json({
    denied: true, ready, demo, loginOrigin: authOrigin,
    error: "This Google account is not on the approved list. Ask the organizers to import your response or try another account.",
  }, 403);
  if (img) {
    if (!content || !canViewImage(snapshot, img, viewer, admin))
      return new Response(null, { status: 404 });
    const url = "/api/kajasep?image=" + img;
    const catalog = snapshot.people.some(p =>
      p.role === "vanguard" && (p.photo === url || p.board === url));
    const ttl = Math.min(300, Math.floor((expiresAt - Date.now()) / 1000));
    return new Response(new Uint8Array(content), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": catalog && ttl > 0
          ? "private, max-age=" + ttl + ", must-revalidate"
          : "private, no-store",
        Vary: "Cookie",
      },
    });
  }
  const images = new Map<string, Buffer>();
  const uploads: Partial<Profile> = {};
  if (action === "save" && !listed)
    for (const k of ["board", "photo"] as const) {
      if (k === "board" && configuredRole !== "vanguard" && !storedVanguard) continue;
      const file = form.get(k);
      if (file instanceof File && file.size) {
        ensure(
          file.size <= maxImageBytes &&
            ["image/jpeg", "image/png", "image/webp"].includes(file.type),
          "Upload a JPG, PNG, or WebP file up to 10 MB per image.",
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
  const processProfile = (db: Database) => {
    if (write && admin && !demo) ensure(isPortalAdmin(db, email, process.env.ADMIN_EMAIL));
    const id = db.accounts[email] ?? crypto.randomUUID();
    const existing = db.people.find((p) => p.id === id);
    ensure(demo || canAccessPortal(configuredRole, existing, listed));
    const identity = portalIdentity(existing, configuredRole, listed, id, session?.user.name ?? "");
    let me = identity.me;
    const view = () => ({
      ...project(db, me, demo, admin),
      sessionRemainingMs: demo ? undefined : Math.max(0, expiresAt - Date.now()),
    });
    const role = me.role;
    if (identity.pendingImport) {
      ensure(!write, "Your Vanguard profile is awaiting import. Refresh after the admin syncs it.");
      return { ...view(), pendingImport: true };
    }
    if (action === "save") {
      ensure(role !== "admin");
      const name = field("name", 80, true),
        major = field("major", 80, role === "vanguard");
      if (role === "ca") {
        const number = me.imported === "ascendant" ? me.number! : field("number", 30, true).toUpperCase();
        ensure(
          !db.people.some((p) => p.id !== id && p.number === number),
          "This Ca-KSEP number is already in use.",
        );
        me = {
          ...me,
          ...uploads,
          id,
          name,
          nick: form.has("nick") ? field("nick", 40) : me.nick,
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
          contact: field("contact", 100),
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
        ensure(me.contact || me.lineId, "Enter a LINE ID or WhatsApp number for PDKT.");
        ensure(me.board, "Upload your moodboard first.");
        rememberVanguardEdits(db, existing, me);
      }
      db.accounts[email] = id;
      db.people = db.people.filter((p) => p.id !== id).concat(me);
    } else if (write) change(db, me, action, field("id"), Date.now(), admin);
    return view();
  };
  return json(write ? await access(true, processProfile, images) : processProfile(snapshot));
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
