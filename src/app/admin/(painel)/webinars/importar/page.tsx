import { ImportWebinar } from "@/components/ImportWebinar";

export default function ImportarPage() {
  return (
    <>
      <h2>Importar webinário</h2>
      <p className="hint" style={{ maxWidth: 760 }}>
        Arquivo JSON exportado por este sistema (aqui ou em outro servidor). Antes de gravar, você vê um resumo. Importar não envia
        mensagem, não aplica tag e não agenda lembrete para ninguém.
      </p>
      <ImportWebinar />
    </>
  );
}
