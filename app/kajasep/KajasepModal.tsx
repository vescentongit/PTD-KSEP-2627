import Image from "next/image";
import {
  faInstagram,
  faLine,
  faLinkedin,
  type IconDefinition,
} from "@fortawesome/free-brands-svg-icons";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  ExternalLink,
} from "lucide-react";
import { useRef, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { deadline, type View } from "@/lib/rules";
import { Modal } from "@/components/Modal";
import { usePortal } from "@/components/portal";
import { InterestTags } from "./InterestTags";
import { ProfilePicture } from "./ProfilePicture";
import "./profile.css";
const BoardViewer = dynamic(() => import("./BoardViewer"));

function LineContact({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 2200);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <button
      className="line-copy"
      aria-label={"Copy LINE ID " + id}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(id);
          setMessage("Copied!");
        } catch {
          setMessage("Select ID to copy");
        }
      }}
    >
      <BrandIcon icon={faLine} />
      <span>{id}</span>
      <Copy size={14} aria-hidden />
      <span role="status">{message}</span>
    </button>
  );
}

export function KajasepModal({
  selected,
  close,
  index,
  total,
  navigate,
}: {
  selected: View["cards"][number];
  close: () => void;
  index: number;
  total: number;
  navigate: (step: number) => void;
}) {
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [expanded, expand] = useState(false);
  const [loaded, setLoaded] = useState("");
  const { data, act, go, now } = usePortal();
  const ca = data.me?.role === "ca",
    entries = data.entries ?? [];
  const active = entries.find(
    (e) => e.state === "active" || e.state === "accepted",
  );
  const traits = selected.traits?.trim() ?? "";
  const words = traits
    .split(/[,;|/\n]/.test(traits) ? /[,;|/\n]+/ : /\s+/)
    .map((word) => word.trim())
    .filter(Boolean);
  return (
    <Modal close={close} className="mentor-dialog">
      <div className="mentor-top">
        <span>KaJaSEP <span>Profile</span></span>
        <div>
          <button
            aria-label="Previous profile"
            disabled={!index}
            onClick={() => navigate(-1)}
          >
            <ChevronLeft size={20} />
          </button>
          <span aria-live="polite">
            {index + 1} / {total}
          </span>
          <button
            aria-label="Next profile"
            disabled={index + 1 === total}
            onClick={() => navigate(1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div
        key={selected.id}
        className="mentor-scroll"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current =
            e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start || expanded || !matchMedia("(max-width: 540px)").matches)
            return;
          const end = e.changedTouches[0];
          const dx = end.clientX - start.x;
          if (
            Math.abs(dx) > 75 &&
            Math.abs(dx) > 2 * Math.abs(end.clientY - start.y)
          )
            navigate(dx < 0 ? 1 : -1);
        }}
      >
        <div className="identity">
          <ProfilePicture name={selected.name} photo={selected.photo} />
          <div>
            <small>Vanguard</small>
            <h2 id="dialog-title">{selected.name}</h2>
            {(selected.lineId || selected.instagram || selected.linkedin) && (
              <div className="social-links">
                {selected.lineId && <LineContact id={selected.lineId} />}
                {selected.instagram && (
                  <a
                    href={selected.instagram}
                    aria-label="Instagram"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BrandIcon icon={faInstagram} /> <span>Instagram</span>
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                )}
                {selected.linkedin && (
                  <a
                    href={selected.linkedin}
                    aria-label="LinkedIn"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BrandIcon icon={faLinkedin} /> <span>LinkedIn</span>
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
        {(selected.faculty || selected.major || selected.mbti) && (
          <div className="tags profile-facts">
            {selected.faculty && (
              <span
                className="fact-code"
                title={`Fakultas · ${selected.faculty}`}
              >
                {selected.faculty}
              </span>
            )}
            {selected.major && <span title="Jurusan">{selected.major}</span>}
            {selected.mbti && (
              <span className="fact-code" title={`MBTI · ${selected.mbti}`}>
                {selected.mbti}
              </span>
            )}
          </div>
        )}
        <button
          className="board-open"
          aria-label="Expand moodboard"
          onClick={() => expand(true)}
        >
          <Image
            className={
              loaded === selected.board ? "board" : "board image-pending"
            }
            onLoad={() => setLoaded(selected.board!)}
            onError={() => setLoaded(selected.board!)}
            unoptimized
            width={700}
            height={400}
            alt={"Moodboard " + selected.nick}
            src={selected.board!}
          />
          <Expand size={18} aria-hidden />
        </button>
        <InterestTags tags={selected.tags} />
        {words.length > 0 && (
          <section className="profile-detail">
            <h3>Tiga Kata</h3>
            <p className="bio">{words.join(", ")}</p>
          </section>
        )}
        {selected.preference && (
          <section className="profile-detail">
            <h3>Preferensi Dejasep</h3>
            <p className="bio">{selected.preference}</p>
          </section>
        )}
        {selected.bio && (
          <section className="profile-detail">
            <h3>Deskripsi</h3>
            <p className="bio">{selected.bio}</p>
          </section>
        )}
      </div>
      <div className="mentor-actions">
        <div>
          <strong>
            {selected.remaining > 0
              ? selected.remaining +
                (selected.remaining === 1
                  ? " slot available"
                  : " slots available")
              : "Full"}
          </strong>
          {selected.capacity > 0 && (
            <span>
              {selected.queued} of {selected.capacity} in queue
            </span>
          )}
        </div>
        {ca &&
          (active ? (
            <button
              className="outline"
              onClick={() => {
                close();
                go("profile");
              }}
            >
              {active.state === "accepted" ? "View my KaJaSEP" : "View my PDKT"}
            </button>
          ) : !data.open || now >= deadline ? (
            <span>Registration closed</span>
          ) : selected.available ? (
            act("join", selected.id, selected.name)
          ) : (
            selected.remaining > 0 && <span>Queue full</span>
          ))}
      </div>
      {expanded && (
        <BoardViewer src={selected.board!} close={() => expand(false)} />
      )}
    </Modal>
  );
}

function BrandIcon({ icon }: { icon: IconDefinition }) {
  const [width, height, , , path] = icon.icon;
  return (
    <svg
      width="20"
      height="20"
      viewBox={`0 0 ${width} ${height}`}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={Array.isArray(path) ? path.join(" ") : path} />
    </svg>
  );
}
