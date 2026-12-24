import { useState } from "react";
import { ProfilePicture } from "./ProfilePicture";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { View } from "@/lib/rules";
import { usePortal } from "@/components/portal";
import { KajasepModal } from "./KajasepModal";
import { InterestTags } from "./InterestTags";
const size = 6;
const alphabet = new Intl.Collator("id", { sensitivity: "base" });
function cardName(profile: View["cards"][number]) {
  return profile.nick?.trim() || profile.name.trim();
}
export function KajasepList({
  cards,
  open,
}: {
  cards: View["cards"];
  open: boolean;
}) {
  const { data } = usePortal();
  const [query, search] = useState(""),
    [only, filter] = useState(false),
    [page, setPage] = useState(0),
    [card, select] = useState("");
  const shown = cards.filter(
    (p) =>
      (!only || p.available) &&
      [p.name, p.nick, p.tags, p.major]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  shown.sort(
    (a, b) =>
      alphabet.compare(cardName(a), cardName(b)) ||
      alphabet.compare(a.name, b.name),
  );
  const pages = Math.ceil(shown.length / size),
    current = Math.max(0, Math.min(page, pages - 1));
  const index = shown.findIndex((p) => p.id === card);
  const selected = shown[index];
  const chosen =
    data.me?.role === "ca" &&
    data.entries?.find((e) => e.state === "active" || e.state === "accepted")
      ?.mentor;
  function turn(n: number) {
    setPage(n);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <div className="line toolbar">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search by name, major, or interest"
            aria-label="Search KaJaSEP"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={(e) => {
              filter(e.target.checked);
              setPage(0);
            }}
          />
          Masih menerima
        </label>
      </div>
      {!open && <p>Registration is currently closed.</p>}
      <div className="cards">
        {shown.slice(current * size, current * size + size).map((p) => (
          <button
            key={p.id}
            className="panel card"
            data-chosen={p.id === chosen}
            onClick={() => select(p.id)}
          >
            <ProfilePicture name={p.name} photo={p.photo} />
            <span className="card-info">
              <small>
                {p.remaining <= 0
                  ? "FULL"
                  : p.id === chosen
                    ? "Your choice"
                    : p.available
                      ? "Slot " + p.queued + "/" + p.capacity
                      : "Full"}
              </small>
              <b>{cardName(p)}</b>
              <span>{p.major}</span>
              <InterestTags tags={p.tags} limit={3} />
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      {!shown.length && (
        <p role="status">
          {cards.length
            ? "No matches found. Try a different search."
            : "No KaJaSEP profiles yet."}
        </p>
      )}
      {pages > 1 && (
        <div className="pager">
          <button
            aria-label="Previous page"
            disabled={!current}
            onClick={() => turn(current - 1)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {current + 1} / {pages}
          </span>
          <button
            aria-label="Next page"
            disabled={current === pages - 1}
            onClick={() => turn(current + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {selected && (
        <KajasepModal
          selected={selected}
          close={() => select("")}
          index={index}
          total={shown.length}
          navigate={(step) => {
            const next = shown[index + step];
            if (next) select(next.id);
          }}
        />
      )}
    </>
  );
}
