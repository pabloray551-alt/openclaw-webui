import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { prisma } from "@/lib/db";

/**
 * Auth.js (NextAuth v5) configuration.
 *
 * Authentication uses email magic links. In development, if AUTH_EMAIL_SERVER
 * is not configured the magic link URL is printed to the server console —
 * no SMTP provider is required to try the app.
 */
const hasEmailServer = Boolean(process.env.AUTH_EMAIL_SERVER);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  pages: {
    signIn: "/login",
    verifyRequest: "/login?verify=1",
  },
  providers: [
    Nodemailer({
      // Nodemailer insists on a truthy `server`. When no SMTP is configured
      // we set a placeholder and override `sendVerificationRequest` below to
      // log the link to the server console instead of actually sending email.
      server:
        process.env.AUTH_EMAIL_SERVER ?? "smtp://localhost:1025",
      from: process.env.AUTH_EMAIL_FROM ?? "no-reply@openclaw.local",
      sendVerificationRequest: hasEmailServer
        ? undefined
        : async ({ identifier, url }) => {
            console.log("\n================ OpenClaw WebUI ================");
            console.log(`Magic login link for ${identifier}:`);
            console.log(url);
            console.log("================================================\n");
          },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
});
