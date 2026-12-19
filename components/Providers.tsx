"use client";
import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, RefreshCw } from "lucide-react";
import { Modal } from "./Modal";
import { Navbar } from "./Navbar";
import { Context, useSessionState, actions } from "./portal";
export function Providers({ children }: { children: ReactNode }) {
  const value = useSessionState();
  const {
    data,
    busy,
    login,
    setLogin,
    ask,
    confirm,
    error,
    fail,
    account,
    send,
    start,
    sync,
  } = value;
  const { me, demo, admin } = data;
  const cohort = me?.role === "ca" ? "Ascendant" : "Vanguard";
  const pathname = usePathname();
  const message = error && (
    <div className="warning" role="alert">
      {error}
      <button onClick={() => fail("")}>Dismiss</button>
    </div>
  );
  return (
    <Context.Provider value={value}>
      <Navbar key={pathname} />
      {!ask && !login && message}
      {pathname === "/" ? (
        children
      ) : !me ? (
        <main className="workspace">
          <h2>Kajasep</h2>
          {data.ready === undefined && !error ? (
            <p>Loading your session…</p>
          ) : (
            <button className="primary" onClick={start}>
              Log in to continue
            </button>
          )}
        </main>
      ) : (
        <main className="workspace">
          <div className="line">
            <small>
              {me.name ? `You are ${me.name} ${cohort}` : cohort}
              {admin && !demo && ""}
            </small>
            <button className="text" disabled={busy} onClick={() => sync()}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
          {children}
        </main>
      )}
      {login && (
        <Modal close={() => setLogin(false)}>
          <h2 id="dialog-title">Log in</h2>
          {message}
          {demo ? (
            <>
              <p>
                Choose a demo account to try the PDKT process with sample data.
              </p>
              {["Ca-KSEP 1", "Ca-KSEP 2", "Vanguard · Nara", "Admin"].map(
                (s, i) => (
                  <button
                    className="outline block"
                    disabled={busy}
                    key={s}
                    onClick={() => account(["ca", "ca2", "v0", "admin"][i])}
                  >
                    {s}
                    <ArrowRight size={17} />
                  </button>
                ),
              )}
            </>
          ) : data.ready ? (
            <button
              className="primary"
              disabled={busy}
              onClick={() => account("google")}
            >
              Log in with Google
            </button>
          ) : (
            <p>
              {busy
                ? "Checking your session…"
                : "Login is unavailable. Please contact the organizers."}
            </p>
          )}
        </Modal>
      )}
      {ask && (
        <Modal
          close={() => {
            confirm(undefined);
            fail("");
          }}
        >
          <h2 id="dialog-title">{actions[ask.action]}?</h2>
          <h3>{ask.name}</h3>
          <p>
            {
              (
                {
                  join: "You can only join one queue at a time. Contact this KaJaSEP within three days. They can see your name, preferred name, photo, faculty and major while your application is active or accepted.",
                  cancel: "You’ll give up your spot and can choose another KaJaSEP.",
                  accept:
                    "Make sure you’ve completed PDKT and shared your decision in a private message.",
                  revoke:
                    "Tell your DeJaSEP privately first. This ends the match and frees one slot. They can apply again only while registration is open. This won’t use your rejection allowance.",
                  reject:
                    "Tell the applicant privately first. Rejecting this application removes it from your queue and uses your only rejection for the program.",
                  timeout:
                    "Confirm that the applicant hasn’t contacted you within three days of joining. This won’t count as a rejection.",
                  meet: "Confirm that PDKT has taken place. The applicant won’t be able to leave the queue after this.",
                  contact:
                    "Confirm that the applicant has contacted you to arrange PDKT.",
                  toggle: "This change applies to all participants.",
                } as Record<string, string>
              )[ask.action]
            }
          </p>
          {message}
          <div className="controls">
            <button
              className="outline"
              onClick={() => {
                confirm(undefined);
                fail("");
              }}
            >
              Back
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => send(ask)}
            >
              {ask.action === "revoke"
                ? "Yes, cancel acceptance"
                : ask.action === "reject" ? "Yes, reject application" : "Yes, continue"}
            </button>
          </div>
        </Modal>
      )}
    </Context.Provider>
  );
}
