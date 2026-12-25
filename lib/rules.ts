export type Role = "admin" | "vanguard" | "ca";
export type Profile = {
  id: string;
  role: Role;
  name: string;
  faculty?: string;
  major?: string;
  number?: string;
  nick?: string;
  tags?: string;
  imported?: "sheets" | "ascendant";
  mbti?: string;
  traits?: string;
  preference?: string;
  bio?: string;
  contact?: string;
  lineId?: string;
  instagram?: string;
  linkedin?: string;
  slots?: number;
  photo?: string;
  board?: string;
};
export type Entry = {
  id: string;
  ca: string;
  mentor: string;
  created: number;
  contacted?: number;
  met?: number;
  end?: number;
  acceptedAt?: number;
  state: "active" | "cancelled" | "accepted" | "revoked" | "rejected" | "timeout" | "full";
};
export type Database = {
  vanguardEdits?: Record<string, (keyof Profile)[]>;
  sheetVersions?: Record<string, string>;
  lastAscendantImport?: number;
  lastImport?: number;
  people: Profile[];
  entries: Entry[];
  open: boolean;
  accounts: Record<string, string>;
};
export function rememberVanguardEdits(db: Database, before: Profile | undefined, after: Profile) {
  const edits = new Set(db.vanguardEdits?.[after.id]);
  for (const key of Object.keys(after) as (keyof Profile)[]) {
    if (key === "id" || key === "role" || key === "imported" || key === "number") continue;
    if ((before?.[key] ?? "") !== (after[key] ?? "")) edits.add(key);
  }
  if (edits.size) {
    db.vanguardEdits ??= {};
    db.vanguardEdits[after.id] = [...edits];
  }
}
export type View = {
  lastAscendantImport?: number;
  pendingImport?: boolean;
  admin: boolean;
  loginOrigin?: string;
  lastImport?: number;
  me?: Profile;
  people: Profile[];
  entries: Entry[];
  open: boolean;
  demo: boolean;
  ready: boolean;
  cards: (Profile & ReturnType<typeof stats>)[];
};
export const deadline = Date.parse("2027-01-20T00:00:00+07:00");
export const wait = 72 * 3600000;
export class Invalid extends Error {}
export function pdktContacts({ lineId, contact }: Profile) {
  const line = lineId?.trim();
  const value = contact?.trim();
  const contacts = line ? [{ label: "LINE ID", value: line }] : [];
  // Older imports copied the LINE ID into contact when WhatsApp was blank.
  if (!value || value.toLowerCase() === line?.toLowerCase() || /^(-+|n\/a)$/i.test(value))
    return contacts;
  const phone = value.replace(/^(?:wa|whatsapp)\s*:?\s*/i, "");
  if (/^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, ""))) {
    contacts.push({ label: "WhatsApp", value: phone });
  } else {
    contacts.push({ label: line ? "Other contact" : "LINE ID", value });
  }
  return contacts;
}
// Only server-managed profiles can carry the admin role.
export function isPortalAdmin(db: Database, verifiedEmail: string, primary?: string) {
  if (verifiedEmail === primary?.trim().toLowerCase()) return true;
  const id = db.accounts[verifiedEmail];
  return !!id && db.people.some(p => p.id === id && p.role === "admin");
}

export function canAccessPortal(
  configured: Role,
  profile: Profile | undefined,
  onVanguardSheet: boolean,
) {
  return configured !== "ca" || onVanguardSheet ||
    (profile?.role === "vanguard" && profile.imported === "sheets") ||
    (profile?.role === "ca" && profile.imported === "ascendant");
}

export function canViewApplicant(entry: Entry, viewer?: Profile) {
  return viewer?.role === "vanguard" && entry.mentor === viewer.id &&
    (entry.state === "active" || entry.state === "accepted");
}

export function canViewImage(db: Database, id: string, viewer?: Profile, admin = false) {
  const url = "/api/kajasep?image=" + id;
  return db.people.some(p =>
    (p.photo === url || p.board === url) &&
    (p.role === "vanguard" || p.id === viewer?.id || admin ||
      (p.role === "ca" && p.photo === url &&
        db.entries.some(e => e.ca === p.id && canViewApplicant(e, viewer)))));
}
export function portalIdentity(
  existing: Profile | undefined,
  configured: Role,
  listed: boolean,
  id: string,
  name: string,
) {
  const pendingImport = listed && configured === "ca" && existing?.role !== "vanguard";
  if (pendingImport) {
    const me: Profile = { id, role: "vanguard", name: name || "Vanguard" };
    return { me, pendingImport };
  }
  const role = existing?.imported === "sheets" || (configured === "admin" && existing?.role === "vanguard")
    ? "vanguard" : configured;
  const me: Profile = existing ?? { role, id, name: role === "admin" ? "Admin" : "" };
  ensure(me.role === role, "Your role has changed. Contact the administrator to update your profile.");
  return { me, pendingImport };
}
export function socialProfile(site: "instagram" | "linkedin", input: string) {
  const value = input.trim();
  if (!value) return undefined;
  const instagram = site === "instagram";
  const match = instagram
    ? value.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]+)\/?(?:[?#].*)?$/i)
    : value.match(/^(?:https?:\/\/)?(?:www\.|[a-z]{2}\.)?linkedin\.com\/in\/([\w-]+)\/?(?:[?#].*)?$/i);
  const handle = match?.[1] ?? value.replace(/^@/, "");
  ensure(
    instagram ? /^(?!\.)(?!.*\.\.)(?!.*\.$)[\w.]{1,30}$/.test(handle) : /^[\w-]+$/.test(handle),
    instagram
      ? "Enter an Instagram username or profile URL."
      : "Enter a LinkedIn username or a linkedin.com/in/ profile URL.",
  );
  return instagram
    ? "https://www.instagram.com/" + handle + "/"
    : "https://www.linkedin.com/in/" + handle + "/";
}
export function ensure(ok: unknown, msg = "This action is not allowed."): asserts ok {
  if (!ok) throw new Invalid(msg);
}
export function stats(db: Database, p: Profile) {
  const rows = db.entries.filter((e) => e.mentor === p.id);
  const accepted = rows.filter((e) => e.state === "accepted").length;
  const queued = rows.filter((e) => e.state === "active").length;
  const remaining = (p.slots ?? 0) - accepted;
  const rejected = rows.some((e) => e.state === "rejected");
  const capacity = remaining > 0 ? remaining + Number(!rejected) : 0;
  return {
    remaining,
    accepted,
    queued,
    capacity,
    rejected,
    available: queued < capacity,
  };
}
export function checkSlots(db: Database, profile: Profile, slots: number) {
  ensure(slots === 1 || slots === 2, "Select 1 or 2 slots.");
  const { accepted, queued, rejected } = stats(db, profile);
  const reserved = queued ? Math.max(1, queued - Number(!rejected)) : 0;
  ensure(slots >= accepted + reserved, "You can’t remove a slot that’s already in use.");
}
export function change(
  db: Database,
  user: Profile,
  action: string,
  id: string,
  now = Date.now(),
  admin = user.role === "admin",
) {
  const { role } = user;
  if (action === "toggle") {
    ensure(admin);
    db.open = !db.open;
    return;
  }
  ensure(
    db.people.some((p) => p.id === user.id),
    "Complete your profile first.",
  );
  if (action === "join") {
    ensure(role === "ca" && db.open && now < deadline, "Registration is closed.");
    ensure(
      !db.entries.some(
        (e) => e.ca === user.id && ["active", "accepted"].includes(e.state),
      ),
      "You’re already in a queue or have a KaJaSEP.",
    );
    const m = db.people.find((p) => p.id === id && p.role === "vanguard");
    ensure(m && stats(db, m).available, "This queue is full.");
    db.entries.push({
      id: crypto.randomUUID(),
      created: now,
      ca: user.id,
      mentor: id,
      state: "active",
    });
    return;
  }
  const e = db.entries.find((e) => e.id === id);
  if (action === "revoke") {
    ensure(e?.state === "accepted", "This match is no longer active. Please refresh.");
    ensure(role === "vanguard" && e.mentor === user.id);
    e.acceptedAt ??= e.end;
    e.state = "revoked";
    e.end = now;
    return;
  }
  ensure(e?.state === "active", "The queue has changed. Please reload the page.");
  if (action === "cancel") {
    ensure(role === "ca" && e.ca === user.id && !e.met);
    e.state = "cancelled";
    e.end = now;
    return;
  }
  ensure(role === "vanguard" && e.mentor === user.id);
  if (action === "contact") {
    ensure(!e.contacted);
    e.contacted = now;
    return;
  }
  if (action === "meet") {
    ensure(!e.met);
    e.contacted ??= now;
    e.met = now;
    return;
  }
  if (action === "timeout") {
    ensure(
      !e.contacted && !e.met && now >= e.created + wait,
      "Three days haven’t passed or the applicant has already contacted you.",
    );
    e.state = "timeout";
  } else {
    ensure(e.met, "Mark PDKT as complete first.");
    const s = stats(db, user);
    if (action === "reject") {
      ensure(!s.rejected, "You’ve already declined one application.");
      e.state = "rejected";
    } else {
      ensure(action === "accept" && s.remaining > 0);
      e.state = "accepted";
      e.acceptedAt = now;
      if (s.remaining === 1)
        for (const other of db.entries)
          if (other.mentor === user.id && other.state === "active") {
            other.state = "full";
            other.end = now;
          }
    }
  }
  e.end = now;
}
export function project(db: Database, me: Profile, demo: boolean, admin = me.role === "admin"): View {
  const entries = db.entries.filter(
    (e) => admin || [e.ca, e.mentor].includes(me.id),
  );
  const cards = db.people
    .filter((p) => p.role === "vanguard")
    .map((p) => ({
      ...p,
      ...stats(db, p),
      contact:
        admin ||
        me.id === p.id ||
        entries.some(
          (e) => e.mentor === p.id && ["active", "accepted"].includes(e.state),
        )
          ? p.contact
          : undefined,
    }));
  const people =
    admin
      ? db.people
      : db.people
          .filter((p) => entries.some((e) => e.ca === p.id))
          .map(({ id, name, role, nick, faculty, major, photo }) =>
            role === "ca" && entries.some(e => e.ca === id && canViewApplicant(e, me))
              ? { id, name, role, nick, faculty, major, photo }
              : { id, name, role });
  return { me, admin, people, entries, cards, open: db.open, demo, ready: true,
    lastAscendantImport: admin ? db.lastAscendantImport : undefined,
    lastImport: admin ? db.lastImport : undefined };
}
