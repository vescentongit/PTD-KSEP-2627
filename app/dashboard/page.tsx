"use client";
import { ArrowRight } from "lucide-react";
import { deadline, wait, type Entry } from "@/lib/rules";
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
  rejected: "Declined",
  cancelled: "Cancelled",
  timeout: "No contact",
  full: "All slots filled",
  active: "Awaiting contact",
};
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
      name = people.find((p) => p.id === e.ca)?.name || "Applicant";
    const ongoing = e.state === "active",
      due = e.met ? Math.min(e.met + wait, deadline) : e.created + wait;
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
        {ca && (ongoing || e.state === "accepted") && (
          <p>
            Contact {m?.nick} · <b>{m?.contact}</b>
          </p>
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
        {ca && ongoing && !e.met && act("cancel", e.id, m?.name || "")}
        {mentor && e.mentor === me?.id && ongoing && (
          <div className="controls">
            {!e.contacted && act("contact", e.id, name)}
            {!e.met && act("meet", e.id, name)}
            {!e.contacted && now >= due && act("timeout", e.id, name)}
            {e.met && act("accept", e.id, name)}
            {e.met && !m?.rejected && act("reject", e.id, name)}
          </div>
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
              Vanguard · {people.length - cards.length} Ca-KSEP ·{" "}
              Matches: {entries.filter((e) => e.state === "accepted").length}
            </p>
            <details>
              <summary>
                Participant list <ArrowRight />
              </summary>
              {people.map((p) => (
                <p key={p.id}>
                  {p.name} · {p.number || "Vanguard"} · {p.faculty} {p.major}
                </p>
              ))}
            </details>
          </>
        )}
      </section>
      {admin && (
        <>
          <SheetSync cohort="vanguard" />
          <SheetSync cohort="ascendant" />
        </>
      )}
      {admin && mentor && (
        <>
          <h3 className="sectionTitle">My DeJaSEP applicants</h3>
          {!entries.some(e => e.mentor === me.id) && <p>No applications yet.</p>}
          {entries.filter(e => e.mentor === me.id).reverse().map(row)}
        </>
      )}
      <h3 className="sectionTitle">
        {ca ? "My PDKT" : admin && mentor ? "Other applications" : mentor ? "DeJaSEP applicants" : "All applications"}
      </h3>
      {!entries.some(e => !admin || !mentor || e.mentor !== me.id) && <p>No applications yet.</p>}
      {entries.filter(e => !admin || !mentor || e.mentor !== me.id).reverse().map(row)}
    </>
  );
}
