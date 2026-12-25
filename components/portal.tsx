"use client";
import {
  useState,
  useEffect,
  useEffectEvent,
  createContext,
  useContext,
} from "react";
import { useRouter } from "next/navigation";

import type { View } from "@/lib/rules";
import { getAuthClient } from "@/lib/auth-client";
import { prepareProfileImages } from "@/lib/profile-upload";

export const actions: Record<string, string> = {
  join: "Join PDKT",
  cancel: "Leave queue",
  contact: "Confirm contact",
  meet: "Mark PDKT as complete",
  accept: "Accept",
  revoke: "Cancel acceptance",
  reject: "Reject",
  timeout: "Close for no contact",
  toggle: "Change registration status",
};
type Page = "home" | "list" | "profile" | "edit";
type Command = { action: string; id: string; name: string };
const paths = {
  home: "/",
  profile: "/dashboard",
  list: "/kajasep",
  edit: "/dashboard/edit",
};
export function useSessionState() {
  const router = useRouter();
  const [data, set] = useState<Partial<View> & { sessionDeadline?: number }>({}),
    [login, setLogin] = useState(false),
    [openingGoogle, setOpeningGoogle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [ask, confirm] = useState<Command>();
  const { me, demo } = data;
  const deadline = data.sessionDeadline;
  useEffect(() => {
    if (deadline === undefined) return;
    const check = () => {
      if (Date.now() >= deadline) location.replace("/?login=1");
    };
    const timer = setTimeout(check, Math.max(0, deadline - Date.now()));
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [deadline]);
  function go(next: Page) {
    setLogin(false);

    confirm(undefined);
    fail("");
    router.push(paths[next]);
    window.scrollTo(0, 0);
  }
  function start() {
    if (me) go(me.name ? "list" : "edit");
    else {
      setLogin(true);
    }
  }
  async function sync(form?: FormData, next?: Page) {
    const welcome = !form && (location.pathname === "/welcome" ||
      new URLSearchParams(location.search).get("welcome") === "1");
    setBusy(true);
    fail("");
    try {
      if (form?.get("action") === "save") await prepareProfileImages(form);
      const res = await fetch(
        "/api/kajasep",
        form ? { method: "POST", body: form } : { cache: "no-store", signal: AbortSignal.timeout(30000) },
      );
      const result = await res.json();
      if (res.status === 401 || (me && !result.me && res.ok && !demo)) {
        location.replace("/?login=1");
        return;
      }
      if (res.status === 403 && result.denied) {
        set({ ready: true, demo: false, loginOrigin: result.loginOrigin });
        setLogin(true);
        fail(result.error);
        if (welcome) router.replace(paths.home);
        return;
      }
      if (!res.ok)
        throw Error(
          result.error || "Your session has expired. Reload the page and log in again.",
        );
      set({
        ...result,
        sessionDeadline: result.sessionRemainingMs === undefined
          ? undefined
          : Date.now() + result.sessionRemainingMs,
      });
      if (!result.me) {
        if (welcome) {
          setLogin(true);
          fail("Google sign-in could not be verified. Please try again.");
          router.replace(paths.home);
          return;
        }
        if (!form && new URLSearchParams(location.search).get("login") === "1") {
          history.replaceState(null, "", location.pathname);
          setLogin(true);
        }
        if (next) go("home");
        return;
      }
      if (!result.me.name) router.replace(paths.edit);
      else if (next) go(next);
      else if (welcome) {
        router.replace(result.me.role === "ca" ? paths.list : paths.profile);
      }
    } catch (e) {
      if (welcome) router.replace(paths.home);
      fail(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const [now, tick] = useState(0);
  const initial = useEffectEvent(() => {
    void sync();
    tick(Date.now());
  });
  useEffect(() => {
    const first = setTimeout(() => initial(), 0);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setOpeningGoogle(false);
    };
    window.addEventListener("pageshow", restore);
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => {
      clearTimeout(first);
      window.removeEventListener("pageshow", restore);
      clearInterval(t);
    };
  }, []);
  async function account(key: string) {
    setBusy(true);
    fail("");
    try {
      if (demo) {
        const f = new FormData();
        f.set("action", "demo");
        f.set("key", key);
        const res = await fetch("/api/kajasep", { method: "POST", body: f });
        if (!res.ok) throw Error();

        await sync(
          undefined,
          !key ? "home" : key.startsWith("ca") ? "list" : "profile",
        );
      } else if (key) {
        setOpeningGoogle(true);
        if (data.loginOrigin && location.origin !== data.loginOrigin) {
          location.assign(data.loginOrigin + "/?login=1");
          return;
        }
        const result = await getAuthClient().signIn.social({
          provider: "google",
          callbackURL: "/welcome",
          disableRedirect: true,
          fetchOptions: { signal: AbortSignal.timeout(30000) },
        });
        if (result.error || !result.data?.url) {
          setOpeningGoogle(false);
          fail(result.error?.status === 403
            ? "Login was blocked. Open the main site and try again."
            : "Google sign-in could not start. Please try again.");
          return;
        }
        location.assign(result.data.url);
      } else {
        const result = await getAuthClient().signOut();
        if (result.error) throw Error();
        set({ ready: true, loginOrigin: data.loginOrigin });
        go("home");
      }
    } catch {
      setOpeningGoogle(false);
      fail(key ? "Could not connect to Google sign-in. Check your connection and try again." : "Could not log out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function send({ action, id }: Command) {
    const f = new FormData();
    f.set("action", action);
    f.set("id", id);
    void sync(f, "profile");
  }
  function act(action: string, id: string, name: string, disabledReason?: string) {
    return (
      <button
        className={["accept", "join"].includes(action) ? "primary" : "outline"}
        data-action={action}
        disabled={busy || !!disabledReason}
        aria-describedby={disabledReason ? `reason-${id}` : undefined}
        onClick={() => confirm({ action, id, name })}
      >
        {actions[action]}
      </button>
    );
  }
  return {
    go,
    start,
    act,
    account,
    sync,
    send,
    busy,
    openingGoogle,
    login,
    setLogin,
    ask,
    confirm,
    now,
    error,
    fail,
    data,
  };
}
export const Context = createContext<ReturnType<typeof useSessionState> | null>(
  null,
);
export function usePortal() {
  const value = useContext(Context);
  if (!value) throw Error("Missing provider");
  return value;
}
