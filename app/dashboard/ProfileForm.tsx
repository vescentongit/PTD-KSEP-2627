import type { Profile } from "@/lib/rules";
import { imageHint } from "@/lib/profile-upload";
export function ProfileForm({
  p,
  submit,
  busy,
}: {
  p: Profile;
  submit: (f: FormData) => void;
  busy: boolean;
}) {
  const v = p.role === "vanguard";
  function input(label: string, key: keyof Profile, max = 80, required = true) {
    return (
      <label>
        {label}
        <input
          name={key}
          maxLength={max}
          required={required}
          defaultValue={p[key]}
        />
      </label>
    );
  }
  return (
    <form
      className="panel edit"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <h2>{p.name ? "Edit profile" : "Complete your profile"}</h2>
      {input("Full name", "name")}
      {v ? (
        <>
          {input("Faculty", "faculty", 60, false)}
          {input("Major", "major")}
          {input("PDKT contact (WhatsApp or private LINE ID)", "contact", 100, false)}
          <small>Leave blank to use your public LINE ID for PDKT.</small>
          <fieldset className="social-fields">
            <legend>Social profiles (optional)</legend>
            <small>Visible to everyone who logs in, even before joining your queue.</small>
            {input("LINE ID", "lineId", 64, false)}
            {input("Instagram username or profile URL", "instagram", 500, false)}
            {input("LinkedIn username or profile URL", "linkedin", 500, false)}
          </fieldset>
          <label>
            DeJaSEP slots
            <select name="slots" defaultValue={p.slots ?? 1}>
              <option value="1">1 Slot, Up to 2 Applicants</option>
              <option value="2">2 Slots, Up to 3 Applicants</option>
            </select>
          </label>
          {input("Interests (optional, separated by commas)", "tags", 500, false)}
          {input("MBTI (optional)", "mbti", 40, false)}
          {input("Three words about you (optional)", "traits", 250, false)}
          <label>
            DeJaSEP preferences (optional)
            <textarea
              name="preference"
              maxLength={1000}
              defaultValue={p.preference}
            />
          </label>
          <label>
            About you
            <textarea
              required
              name="bio"
              maxLength={1500}
              defaultValue={p.bio}
            />
          </label>
        </>
      ) : (
        <>
          {input("Faculty", "faculty", 60)}
          {input("Major (optional)", "major", 80, false)}
          {p.imported === "ascendant" ? (
            <p>Ca-KSEP number · {p.number}</p>
          ) : input("Ca-KSEP number", "number", 30)}
          <small>Your chosen KaJaSEP can see your name, preferred name, photo, faculty and major while your application is active or accepted.</small>
        </>
      )}
      {input(v ? "Preferred name" : "Preferred name (optional)", "nick", 40, v)}
      {(["photo", "board"] as const).map((k) =>
        k === "photo" || v ? (
          <label key={k}>
            {k === "photo" ? "Profile picture (optional)" : "Moodboard (shown in your profile details)"}{" "}
            {p[k] && "· Leave blank to keep your current image"}
            <input
              type="file"
              name={k}
              accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif"
              required={k === "board" && !p.board}
            />
          </label>
        ) : null
      )}
      <small>{imageHint} Large uploads are compressed automatically.</small>
      <button className="primary" disabled={busy}>
        Save profile
      </button>
    </form>
  );
}
