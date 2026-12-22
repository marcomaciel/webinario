/**
 * Depoimentos-modelo SÓ para a pré-visualização do admin (/admin/preview), quando o campo está vazio,
 * para ver o layout completo. Nunca são gravados no banco nem aparecem na página pública
 * (há um teste que garante que só a pré-visualização importa este arquivo).
 */
export const SAMPLE_TESTIMONIALS = [
  { name: "Ana", text: "Eu achava que não sentia nada. No primeiro exercício já percebi diferença nas mãos.", photoUrl: "" },
  { name: "Carlos", text: "Aula direta e fácil de acompanhar. Passei a aplicar Reiki com muito mais segurança.", photoUrl: "" },
  { name: "Helena", text: "Moro em Portugal e acompanhei tudo no meu ritmo. A explicação é muito clara.", photoUrl: "" },
];
