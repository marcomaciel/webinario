import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidSlug, slugify } from "../src/lib/slug.ts";
import { parseVturbEmbed } from "../src/lib/vturb.ts";
import { isValidCode, newCode } from "../src/lib/codes.ts";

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
