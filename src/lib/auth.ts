import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { prisma } from "@/lib/db";

/**
 * Конфигурация Auth.js (NextAuth v5).
 *
 * Аутентификация — по email magic link. В dev-режиме, если AUTH_EMAIL_SERVER
 * не задан, URL magic-link печатается в консоль сервера — SMTP-провайдер
 * не нужен, чтобы попробовать приложение.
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
      // Nodemailer требует truthy `server`. Когда SMTP не настроен,
      // мы ставим плейсхолдер и переопределяем `sendVerificationRequest`
      // ниже, чтобы вместо отправки письма писать ссылку в консоль сервера.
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
