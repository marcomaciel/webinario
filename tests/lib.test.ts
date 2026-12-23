import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidSlug, slugify } from "../src/lib/slug.ts";
import { parseVturbEmbed } from "../src/lib/vturb.ts";
import { isValidCode, newCode } from "../src/lib/codes.ts";
import { nextSlots, parseTime } from "../src/lib/slots.ts";
import { composePhone } from "../src/lib/phone.ts";
import { buildFields, formatWhen, linkTail, messageVars, parseTemplates, prefixWarning, sendResult } from "../src/lib/whatsapp.ts";

const EMBED = `<vturb-smartplayer id="vid-6a11c692745d41ed7058c357" style="display: block; margin: 0 auto; width: 100%; "></vturb-smartplayer> <script type="text/javascript"> var s=document.createElement("script"); s.src="https://scripts.converteai.net/cddf086f-b911-45e1-9f27-40bc790eda73/players/6a11c692745d41ed7058c357/v4/player.js", s.async=!0,document.head.appendChild(s); </script>`;

test("slug legível a partir do título", () => {
  assert.equal(slugify("Reiki Nível 1: Cura Energética!"), "reiki-nivel-1-cura-energetica");
  assert.ok(isValidSlug("reiki-nivel-1"));
  assert.ok(!isValidSlug("admin"));
  assert.ok(!isValidSlug("Com Espaço"));
});

test("embed do VTurb vira conta + player", () => {
  assert.deepEqual(parseVturbEmbed(EMBED), {
    account: "cddf086f-b911-45e1-9f27-40bc790eda73",
    player: "6a11c692745d41ed7058c357",
  });
  assert.equal(parseVturbEmbed("<iframe src='https://youtube.com'>"), null);
  assert.equal(parseVturbEmbed(EMBED.replace('vid-6a11c692745d41ed7058c357', "vid-000000000000000000000000")), null);
});

test("código pessoal", () => {
  const c = newCode();
  assert.equal(c.length, 8);
  assert.ok(isValidCode(c));
  assert.ok(!/[01ilo]/.test(c));
  assert.ok(!isValidCode("a'; drop"));
});

import { normalizePhone, splitBrPhone } from "../src/lib/phone.ts";
import { checkFormToken, formToken } from "../src/lib/formtoken.ts";

test("WhatsApp normalizado com DDI", () => {
  assert.equal(normalizePhone("(11) 98888-7777"), "5511988887777");
  assert.equal(normalizePhone("+55 21 97777-6666"), "5521977776666");
  assert.equal(normalizePhone("1133334444"), "551133334444");
  assert.equal(normalizePhone("+351 912 345 678"), "351912345678");
  assert.equal(normalizePhone("123"), null);
  assert.equal(normalizePhone("11 88888-7777"), null); // celular com 9 dígitos começa com 9
  assert.deepEqual(splitBrPhone("5511988887777"), { ac: "11", number: "988887777" });
});

test("carimbo do formulário", () => {
  const t = formToken(Date.now() - 5000);
  assert.equal(checkFormToken(t), "ok");
  assert.equal(checkFormToken(formToken()), "rapido");
  assert.equal(checkFormToken(t.replace(/.$/, (c) => (c === "a" ? "b" : "a"))), "invalido");
  assert.equal(checkFormToken("lixo"), "invalido");
});

test("horários da inscrição: próximos a partir de agora, pulando os que começam em menos de 1 hora", () => {
  assert.equal(parseTime("20h"), "20:00");
  assert.equal(parseTime("19h30"), "19:30");
  assert.equal(parseTime("9:05"), "09:05");
  assert.equal(parseTime("25:00"), null);
  const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m);
  const labels = (now: Date, times: string[], n: number) => nextSlots(times, n, now).map((s) => s.label);
  assert.deepEqual(labels(at(15), ["20:00"], 2), ["hoje às 20h", "amanhã às 20h"]);
  assert.deepEqual(labels(at(19, 30), ["20:00"], 2), ["amanhã às 20h", "Qui às 20h"]);
  assert.deepEqual(labels(at(18, 59), ["20:00"], 1), ["hoje às 20h"]);
  assert.deepEqual(labels(at(10), ["19:00", "20:30"], 3), ["hoje às 19h", "hoje às 20h30", "amanhã às 19h"]);
  assert.deepEqual(labels(at(19, 10), ["19:00", "20:30"], 2), ["hoje às 20h30", "amanhã às 19h"]);
});

test("WhatsApp com país", () => {
  assert.equal(composePhone("55", "(11) 99999-0000"), "5511999990000");
  assert.equal(composePhone("351", "912 345 678"), "351912345678");
  assert.equal(composePhone("351", "+351 912 345 678"), "351912345678");
  assert.equal(composePhone("351", "212345678"), null); // fixo, não é celular
  assert.equal(composePhone("44", "07400 123456"), "447400123456");
  assert.equal(composePhone("1", "(555) 123-4567"), "15551234567");
  assert.equal(composePhone("55", "123"), null);
});


test("WhatsApp: variáveis do template, valores e resposta do envio", () => {
  const [t, img] = parseTemplates({ templates: [
    { id: "9", name: "aula", language: "pt_BR", status: "APPROVED", components: [{ type: "HEADER", format: "TEXT", text: "Oi {{1}}" }, { type: "BODY", text: "{{2}} e {{1}}, link {{3}}" }] },
    { id: "8", name: "img", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "x" }] },
  ] });
  assert.deepEqual(t.vars.map((v) => v.key), ["header.1", "1", "2", "3"]);
  assert.ok(img.unsupported);
  const now = new Date("2026-12-23T15:00:00Z");
  assert.equal(formatWhen(new Date("2026-12-23T23:00:00Z"), "America/Sao_Paulo", now), "hoje às 20:00");
  assert.equal(formatWhen(new Date("2026-12-24T20:00:00Z"), "Europe/Lisbon", now), "amanhã às 20:00");
  assert.equal(formatWhen(null, "", now), "agora");
  const f = buildFields(
    { templateId: "9", name: "aula", language: "pt_BR", vars: [{ key: "1", label: "", source: "primeiro_nome" }, { key: "2", label: "", source: "fixo", text: "Kátia" }, { key: "3", label: "", source: "link" }] },
    { name: " Maria  Silva", title: "Aula", reminderAt: null, timeZone: "", link: "https://x/a?id=1" },
  );
  assert.deepEqual(f, { "1": "Maria", "2": "Kátia", "3": "https://x/a?id=1" });
  assert.equal(sendResult({ error: null, Messages: [{ success: true, messageId: "wamid.1", error: null }] }).ok, true);
  assert.equal(sendResult({ error: null, Messages: [{ success: false, error: "(#131026)" }] }).ok, false);
});

test("WhatsApp: botão de URL com variável manda só o final do link pessoal", () => {
  const [t] = parseTemplates({ templates: [{ id: "5", status: "APPROVED", components: [
    { type: "BODY", text: "{{1}}" },
    { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Não posso" }, { type: "URL", text: "Assistir", url: "https://aula.x.com/{{1}}" }] },
  ] }] });
  assert.equal(t.unsupported, undefined);
  assert.deepEqual(t.vars.map((v) => [v.key, v.prefix]), [["1", undefined], ["button.1", "https://aula.x.com/"]]);
  assert.equal(linkTail("https://aula.x.com/aula-reiki?id=ab12cd34", "https://aula.x.com/"), "aula-reiki?id=ab12cd34");
  assert.equal(linkTail("http://localhost:3000/aula-reiki?id=ab12cd34", "https://aula.x.com/"), "aula-reiki?id=ab12cd34");
  assert.equal(prefixWarning("https://aula.x.com/", "https://aula.x.com"), "");
  assert.ok(prefixWarning("https://outro.com/", "https://aula.x.com"));
  const values = { "1": "Maria", "button.1": "aula-reiki?id=ab12cd34" };
  assert.deepEqual(messageVars(values, "lista"), { Fields: { "1": "Maria" }, ButtonFields: [{ "1": "aula-reiki?id=ab12cd34" }] });
  assert.deepEqual(messageVars(values, "campos"), { Fields: values });
});
