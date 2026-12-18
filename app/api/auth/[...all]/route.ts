import { auth } from "@/lib/auth";
function handle(req: Request) {
  return auth
    ? auth.handler(req)
    : new Response("Google login hasn’t been configured.", { status: 503 });
}
export { handle as GET, handle as POST };
