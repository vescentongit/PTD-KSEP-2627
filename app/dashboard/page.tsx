"use client";
import { ArrowRight, UserRound } from "lucide-react";
import { useState } from "react";
import { canViewApplicant, deadline, pdktContacts, wait, type Entry, type Profile } from "@/lib/rules";
import { Modal } from "@/components/Modal";
import { ProfilePicture } from "../kajasep/ProfilePicture";
import { usePortal } from "@/components/portal";
import { SheetSync } from "./SheetSync";
import Image from "next/image";
const dates = (n: number) =>
  new Date(n).toLocaleString("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }) + " WIB";
const labels = {
  accepted: "Accepted",
  revoked: "Acceptance cancelled by KaJaSEP",
  rejected: "Rejected",
  cancelled: "Cancelled",
  timeout: "No contact",
  full: "All slots filled",
  active: "Awaiting contact",
};
function ApplicantProfile({ person }: { person: Profile }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="outline"
        aria-haspopup="dialog"
        aria-label={`View profile of ${person.name}`}
        onClick={() => setOpen(true)}
      >
        <UserRound size={17} aria-hidden="true" /> View profile
      </button>
      {open && (
        <Modal close={() => setOpen(false)}>
          <div className="identity">
            <ProfilePicture name={person.name} photo={person.photo} />
            <div>
              <small>Ascendant</small>
              <h2 id="dialog-title">{person.name}</h2>
              {person.nick && <p>{person.nick}</p>}
            </div>
          </div>
          {(person.faculty || person.major) && (
            <div className="tags profile-facts">
              {person.faculty && <span title="Faculty">{person.faculty}</span>}
              {person.major && <span title="Major">{person.major}</span>}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

export default function Dashboard() {
  const { data, now, go, start, act } = usePortal();
  const { me, people = [], cards = [], entries = [] } = data;
  if (!me) {
  return (
    <section className="panel overview">
      <p>Memuat dasbor...</p>
    </section>
    );
  }

  const admin = data.admin,
    ca = me?.role === "ca",
    mentor = me?.role === "vanguard";
  function row(e: Entry) {
    const m = cards.find((p) => p.id === e.mentor),
      applicant = people.find((p) => p.id === e.ca),
      name = applicant?.name || "Applicant";
    const ongoing = e.state === "active",
      due = e.met ? Math.min(e.met + wait, deadline) : e.created + wait;
    const rejectReason = m?.rejected
      ? "You’ve used your one rejection for this program."
      : !e.met
        ? "Mark PDKT as complete to enable Reject."
        : undefined;
    return (
      <article className="panel" key={e.id}>
        <div className="line">
          <h3>{admin ? name + " → " + m?.name : ca ? m?.name : name}</h3>
          <strong>
            {ongoing && e.met
              ? "Awaiting decision"
              : ongoing && e.contacted
                ? "Awaiting PDKT"
                : labels[e.state]}
          </strong>
        </div>
        <small>
          Applied on {dates(e.created)} {e.met && " · PDKT " + dates(e.met)}
        </small>
        {ca && m && (ongoing || e.state === "accepted") && (
          <div className="pdkt-contacts">
            <strong>Contact {m.nick || m.name}</strong>
            {pdktContacts(m).map(({label, value}) => (
              <div key={label}>{label} · <b>{value}</b></div>
            ))}
          </div>
        )}
        {ongoing && (!e.contacted || e.met) && (
          <p>
            {e.met ? "Decision due" : "Contact deadline"} ·{" "}
            {dates(due)} {now >= due && " · Overdue"}
          </p>
        )}
        {ca && e.state === "accepted" && (
          <p>Schedule your Lamaran with your KaJaSEP for 15–19 January 2027.</p>
        )}
        {e.state === "revoked" && e.end && (
          <p>
            {e.acceptedAt && <>Accepted on {dates(e.acceptedAt)} · </>}
            Cancelled on {dates(e.end)}
          </p>
        )}
        {ca && ongoing && !e.met && act("cancel", e.id, m?.name || "")}
        {canViewApplicant(e, me) && (
          <>
            <div className="controls">
              {applicant?.role === "ca" && <ApplicantProfile person={applicant} />}
              {e.state === "accepted" && act("revoke", e.id, name)}
              {ongoing && (
                <>
                  {!e.contacted && act("contact", e.id, name)}
                  {!e.met && act("meet", e.id, name)}
                  {!e.contacted && now >= due && act("timeout", e.id, name)}
                  {e.met && act("accept", e.id, name)}
                  {act("reject", e.id, name, rejectReason)}
                </>
              )}
            </div>
            {ongoing && rejectReason && <small id={`reason-${e.id}`}>{rejectReason}</small>}
          </>
        )}
      </article>
    );
  }
  const mine = cards.find((p) => p.id === me?.id);
  return (
    <>
      <section className="panel overview">
        {ca && me.photo && (
          <Image className="ascendant-photo" src={me.photo} alt="Your profile picture" width={96} height={96} unoptimized />
        )}
        <h2>{admin ? "Admin dashboard" : me.name}</h2>
        {data.pendingImport && (
          <p>Your email matches the Vanguard list. Your profile will appear in the catalog after the admin imports it. Refresh this page after the import.</p>
        )}
        {ca && (
          <p>
            {me.nick && <>{me.nick} · </>}
            {me.number} · {[me.faculty, me.major].filter(Boolean).join(" · ")}
          </p>
        )}
        {mine && (
          <p>
            {mine.accepted}/{mine.slots} slots filled · {mine.queued} in the queue
            · Rejections left: {mine.rejected ? 0 : 1}
          </p>
        )}
        <div className="controls">
          <button className="primary" onClick={start}>
            Find your KaJaSEP! <ArrowRight size={17} />
          </button>
          {!data.pendingImport && (!admin || mentor) && (
            <button className="outline" onClick={() => go("edit")}>
              Edit profile
            </button>
          )}
          {admin &&
            act(
              "toggle",
              "",
              data.open ? "Close registration" : "Open registration",
            )}
        </div>
        {admin && (
          <>
            <p>
              Registration is {data.open ? "open" : "closed"} · {cards.length}{" "}
              Vanguard · {people.filter(p => p.role === "ca").length} Ca-KSEP ·{" "}
              Matches: {entries.filter((e) => e.state === "accepted").length}
            </p>
            <h3>Participant list</h3>
            {(["vanguard", "ca"] as const).map(role => {
              const participants = people.filter(p => p.role === role);
              return (
                <details key={role}>
                  <summary>
                    {role === "vanguard" ? "Vanguard" : "Ascendant"} ({participants.length})
                    <ArrowRight />
                  </summary>
                  {!participants.length && <p>No participants yet.</p>}
                  {participants.map((p, index) => (
                    <p key={p.id}>
                      {index + 1}. {[p.name, p.number, p.faculty, p.major].filter(Boolean).join(" · ")}
                    </p>
                  ))}
                </details>
              );
            })}
          </>
        )}
      </section>
      {admin && (
        <>
          <SheetSync cohort="vanguard" />
          <SheetSync cohort="ascendant" />
        </>
      )}
      {mentor && (
        <>
          <h3 className="sectionTitle">My DeJaSEP applicants</h3>
          {!entries.some(e => e.mentor === me.id) && <p>No applications yet.</p>}
          {entries.filter(e => e.mentor === me.id).reverse().map(row)}
        </>
      )}
      {(ca || admin) && (
        <>
          <h3 className="sectionTitle">
            {ca ? "My PDKT" : mentor ? "Other applications" : "All applications"}
          </h3>
          {!entries.some(e => !mentor || e.mentor !== me.id) && <p>No applications yet.</p>}
          {entries.filter(e => !mentor || e.mentor !== me.id).reverse().map(row)}
        </>
      )}
    </>
  );
}
