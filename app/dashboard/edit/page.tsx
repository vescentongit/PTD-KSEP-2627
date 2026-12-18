"use client";
import { ProfileForm } from "../ProfileForm";
import { usePortal } from "@/components/portal";
export default function EditProfile() {
  const {
    data: { me, pendingImport },
    sync,
    busy,
  } = usePortal();
  if (pendingImport)
    return <p>Your Vanguard profile is awaiting import. Refresh after the admin syncs it.</p>;
  if (!me || me.role === "admin")
    return <p>The admin profile is managed through the server settings.</p>;
  return (
    <ProfileForm
      p={me}
      busy={busy}
      submit={(f) => {
        f.set("action", "save");
        sync(f, "profile");
      }}
    />
  );
}
