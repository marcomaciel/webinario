import { WhatsappTest } from "@/components/WhatsappTest";

export default function WhatsappPage() {
  return (
    <>
      <h2>Teste de WhatsApp da Leadlovers</h2>
      <p className="hint" style={{ maxWidth: 760 }}>
        Para descobrir o que a sua conta aceita antes de usar no lembrete. Nada aqui é enviado sozinho: cada chamada só acontece
        quando você clica. A resposta aparece crua, como a Leadlovers devolveu (o token nunca aparece).
      </p>
      <WhatsappTest />
    </>
  );
}
