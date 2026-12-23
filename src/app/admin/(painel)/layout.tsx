import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { logout } from "../actions";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="admin">
      <header>
        <strong>Aulas</strong>
        <Link href="/admin">Webinários</Link>
        <Link href="/admin/integracoes">Integrações</Link>
        <Link href="/admin/whatsapp">Teste WhatsApp</Link>
        <Link href="/admin/email-sequencia">Teste e-mail</Link>
        <Link href="/admin/alertas">Alertas</Link>
        <Link href="/admin/configuracoes">Configurações</Link>
        <span style={{ marginLeft: "auto" }} className="hint">{s.email}</span>
        <form action={logout}>
          <button className="secondary">Sair</button>
        </form>
      </header>
      <main>{children}</main>
    </div>
  );
}
