import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aula",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      {/* extensões do navegador (ex.: ColorZilla põe cz-shortcut-listen) mexem no <body> antes do React; só os atributos dele são ignorados */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
