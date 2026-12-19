import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type AdminSession = { adminId?: number; email?: string };

function options(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("SESSION_SECRET precisa ter 32+ caracteres");
  return {
    password,
    cookieName: "wb_admin",
    ttl: 60 * 60 * 24 * 7,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES,
      path: "/",
    },
  };
}

export async function getSession() {
  return getIronSession<AdminSession>(await cookies(), options());
}

/** Use no topo de páginas/ações do painel. */
export async function requireAdmin() {
  const s = await getSession();
  if (!s.adminId) redirect("/admin/login");
  return s;
}
