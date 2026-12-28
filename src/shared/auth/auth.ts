import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authenticateUser } from "@/src/modules/identity/application/authenticate-user";
import { credentialsSchema } from "@/src/modules/identity/validation/schemas";
import { authConfig } from "./auth.config";
import { loginRateLimiter } from "./rate-limit";

function getRateLimitKey(request: Request | undefined, email: string): string {
  const forwardedFor = request?.headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() || request?.headers.get("x-real-ip")?.trim() || "local";
  return `${ip}:${email}`;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = credentialsSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        });

        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;

        if (!loginRateLimiter.check(getRateLimitKey(request, email)).allowed) {
          return null;
        }

        const user = await authenticateUser(email, password);
        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
        };
      },
    }),
  ],
});
