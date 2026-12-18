export function InterestTags({ tags, limit }: { tags?: string; limit?: number }) {
  const interests = tags
    ?.split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (!interests?.length) return null;
  return (
    <span className="tags">
      {interests.slice(0, limit).map((tag, i) => (
        <span key={i}>{tag}</span>
      ))}
      {limit !== undefined && interests.length > limit && (
        <span aria-label="More interests">...</span>
      )}
    </span>
  );
}
