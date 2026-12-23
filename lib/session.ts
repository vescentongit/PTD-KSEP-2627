export const sessionPolicy = {
  expiresIn: 24 * 60 * 60,
  disableSessionRefresh: true,
};

export function sessionDeadline(session: { createdAt: Date; expiresAt: Date }) {
  return Math.min(
    session.expiresAt.getTime(),
    session.createdAt.getTime() + sessionPolicy.expiresIn * 1000,
  );
}
