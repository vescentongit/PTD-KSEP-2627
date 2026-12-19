import Image from "next/image";
import {
  faInstagram,
  faLine,
  faLinkedin,
  type IconDefinition,
} from "@fortawesome/free-brands-svg-icons";
import { ExternalLink } from "lucide-react";
import { deadline, type View } from "@/lib/rules";
import { Modal } from "@/components/Modal";
import { usePortal } from "@/components/portal";
import { InterestTags } from "./InterestTags";
import { ProfilePicture } from "./ProfilePicture";
export function KajasepModal({
  selected,
  close,
}: {
  selected: View["cards"][number];
  close: () => void;
}) {
  const { data, act, go, now } = usePortal();
  const ca = data.me?.role === "ca",
    entries = data.entries ?? [];
  const active = entries.some(
    (e) => e.state === "active" || e.state === "accepted",
  );
  const traits = selected.traits?.trim() ?? "";
  const words = traits
    .split(/[,;|/\n]/.test(traits) ? /[,;|/\n]+/ : /\s+/)
    .map((word) => word.trim())
    .filter(Boolean);
  return (
    <Modal close={close}>
      <div className="identity">
        <ProfilePicture name={selected.name} photo={selected.photo} />
        <div>
          <small>Vanguard</small>
          <h2 id="dialog-title">{selected.name}</h2>
          {(selected.lineId || selected.instagram || selected.linkedin) && (
            <div className="social-links">
              {selected.lineId && (
                <span>
                  <BrandIcon icon={faLine} />
                  <span>
                    <b>{selected.lineId}</b>
                  </span>
                </span>
              )}
              {selected.instagram && (
                <a
                  href={selected.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <BrandIcon icon={faInstagram} /> Instagram{" "}
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              )}
              {selected.linkedin && (
                <a
                  href={selected.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <BrandIcon icon={faLinkedin} /> LinkedIn{" "}
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
      {(selected.faculty || selected.major || selected.mbti) && (
        <div className="tags profile-facts">
          {selected.faculty && <span className="fact-code" title={`Fakultas · ${selected.faculty}`}>{selected.faculty}</span>}
          {selected.major && <span title="Jurusan">{selected.major}</span>}
          {selected.mbti && <span className="fact-code" title={`MBTI · ${selected.mbti}`}>{selected.mbti}</span>}
        </div>
      )}
      <a href={selected.board} target="_blank" rel="noreferrer">
        <Image
          className="board"
          unoptimized
          width={700}
          height={400}
          alt={"Moodboard " + selected.nick}
          src={selected.board!}
        />
      </a>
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
      <p>
        {selected.queued}/{selected.capacity}
      </p>
      {ca &&
        (active ? (
          <button
            className="outline"
            onClick={() => {
              close();
              go("profile");
            }}
          >
            View my PDKT status
          </button>
        ) : !data.open || now >= deadline ? (
          <p>Registration is closed.</p>
        ) : selected.available ? (
          act("join", selected.id, selected.name)
        ) : (
          <p>This queue is full.</p>
        ))}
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
