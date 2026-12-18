import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, UserRound, X } from "lucide-react";
import { usePortal } from "./portal";

const sections = [["home", "Home"]];
export function Navbar() {
  const {
    data: { me },
    account,
    start,
    go,
  } = usePortal();
  const path = usePathname();
  const [menu, toggle] = useState(false),
    [hidden, hide] = useState(false),
    [section, setSection] = useState("home");
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    let y = window.scrollY;
    const update = () => {
      const next = Math.max(0, window.scrollY);
      if (Math.abs(next - y) > 6 || next < 100) {
        hide(next > 110 && next > y);
        y = next;
      }
      if (path === "/") {
        const current = sections.filter(
          ([id]) =>
            (document.getElementById(id)?.getBoundingClientRect().top ??
              Infinity) <
            window.innerHeight * 0.4,
        );
        setSection(current.at(-1)?.[0] ?? "home");
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    const outside = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) toggle(false);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", update);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [path]);
  const close = () => toggle(false);
  return (
    <header
      ref={header}
      data-hidden={hidden && !menu}
      style={{ maxWidth: "720px", width: "90%", marginInline: "auto" }}
    >
      <Link href="/#home" className="brand" onClick={close}>
        <Image
          loading="eager"
          width={333}
          height={176}
          unoptimized
          src="/LOGO PTD PUTIH.png"
          alt="Logo KSEP ITB"
          style={{ height: "36px", width: "auto" }}
        />
      </Link>

      <nav id="navigation" aria-label="Main navigation" className={menu ? "visible" : ""}>
        {sections.map(([id, title]) => (
          <Link
            key={id}
            href={"/#" + id}
            onClick={close}
            aria-current={
              path === "/" && section === id ? "location" : undefined
            }
          >
            {title}
          </Link>
        ))}
        {me?.name && (
          <Link
            href="/kajasep"
            aria-current={path === "/kajasep" ? "page" : undefined}
            onClick={close}
          >
            KaJaSEP
          </Link>
        )}
        {me && (
          <button
            onClick={() => {
              close();
              account("");
            }}
          >
            <LogOut size={16} /> Log out
          </button>
        )}
      </nav>
      <button
        className="signin"
        onClick={() => {
          close();
          if (me) go(me.name ? "profile" : "edit");
          else start();
        }}
      >
        <UserRound size={17} />
        {me ? "Profile" : "Login"}
      </button>
      <button
        className="icon hamburger"
        aria-label="Menu"
        aria-controls="navigation"
        aria-expanded={menu}
        onClick={() => toggle(!menu)}
      >
        {menu ? <X /> : <Menu />}
      </button>
    </header>
  );
}
