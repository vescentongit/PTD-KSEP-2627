import Image from "next/image";
import { useState } from "react";
import type { Profile } from "@/lib/rules";

export function ProfilePicture({
  name,
  photo,
}: Pick<Profile, "name" | "photo">) {
  const [loaded, setLoaded] = useState("");
  const [failed, setFailed] = useState("");
  if (photo && photo !== failed) {
    return (
      <Image
        className={loaded === photo ? "profile-picture" : "profile-picture image-pending"}
        onLoad={() => setLoaded(photo)}
        onError={() => setFailed(photo)}
        src={photo}
        unoptimized
        width={180}
        height={180}
        alt={name + "’s profile picture"}
      />
    );
  }
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span className="profile-picture" aria-hidden="true">
      {initials.toUpperCase()}
    </span>
  );
}
