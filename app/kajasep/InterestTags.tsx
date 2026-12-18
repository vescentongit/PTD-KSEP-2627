export function InterestTags({ tags }: { tags?: string }) {
  const interests = tags?.split(",").map((tag) => tag.trim()).filter(Boolean);
  if (!interests?.length) return null;
  return (
    <span className="tags">
      {interests.map((tag, i) => (
        <span key={i}>{tag}</span>
      ))}
    </span>
  );
}
