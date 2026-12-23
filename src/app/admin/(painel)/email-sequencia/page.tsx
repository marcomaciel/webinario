import { SequenceTest } from "@/components/SequenceTest";

export default function EmailSequenciaPage() {
  return (
    <>
      <h2>Teste de e-mail por sequência da Leadlovers</h2>
      <p className="hint" style={{ maxWidth: 760 }}>
        Para medir quanto tempo a Leadlovers leva para colocar um lead numa sequência pela API nova (api.leadlovers.com) antes de usar
        isso no lembrete. Nada é feito sozinho: cada chamada só acontece quando você clica. A resposta aparece crua, com a hora do pedido
        (o token nunca aparece).
      </p>
      <SequenceTest />
    </>
  );
}
