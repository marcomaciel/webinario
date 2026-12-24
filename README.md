# Aulas sob demanda (Universidade Reiki)

Sistema próprio de aula gravada: cada lead assiste do começo quando entra, pelo link pessoal
`https://aula.universidadereiki.com/{slug}?id={código}`. O vídeo é do VTurb, a comunicação (e-mail e WhatsApp)
é da Leadlovers e o checkout é da Hotmart. O app guarda inscrições e marcos no próprio banco e copia cada marco
como tag na Leadlovers.

## Rodar no Mac (local)

Precisa de Node 22 e Docker (Docker Desktop ou OrbStack).

```bash
cd /Users/marco/dev/webinario
cp .env.example .env.local        # preencha (veja abaixo)
docker compose -f docker-compose.local.yml up -d db   # sobe o Postgres
npm install
npm run dev                       # http://localhost:3000
```

No `.env.local`:

- `LEADLOVERS_TOKEN`: seu token (Meu perfil > LeadLovers API).
- `LEADLOVERS_HOOK_SECRET`: rode `openssl rand -hex 16` e cole.
- `SESSION_SECRET`: rode `openssl rand -hex 32` e cole.
- `ADMIN_EMAIL` e `ADMIN_PASSWORD`: seu acesso ao painel (criado na primeira subida).
- SMTP: pode ficar vazio no local; os alertas aparecem em `/admin/alertas`.

As tabelas são criadas sozinhas quando o app sobe.

### Ver o vídeo do VTurb no local

O VTurb não toca em `localhost`. Por isso o teste local usa o domínio real apontado para o seu Mac:

1. No VTurb, libere o domínio `aula.universidadereiki.com` no player.
2. No Mac: `sudo sh -c 'echo "127.0.0.1 aula.universidadereiki.com" >> /etc/hosts'`
3. Abra `http://aula.universidadereiki.com:3000/admin`.

Quando for para o Coolify, apague essa linha do `/etc/hosts` (`sudo nano /etc/hosts`), senão o seu Mac continua
abrindo a versão local.

## Páginas públicas

- `/{slug}`: página de inscrição (endereço dos anúncios). Os `utm_*` do link ficam guardados na inscrição.
  A pessoa escolhe "Agora" ou o horário diário do webinário nos próximos dias (campo "Horário diário" e quantos dias
  mostrar, de 1 a 3). WhatsApp com país (DDI pré-selecionado pelo fuso do aparelho; Brasil valida DDD e celular).
  Link da aula sem inscrição válida, e `/{slug}/entrar` com e-mail não inscrito, levam a esta página com um aviso. Horário que começa em menos de 1 hora some e entra o seguinte. Calculado no fuso do
  aparelho e guardado em UTC; 10 minutos antes do horário escolhido o app aplica `{slug}-lembrete` (compensa atraso de e-mail e WhatsApp). Quem abre o link antes do horário vê a sala de espera (contagem até a hora, sem player; abre a aula sozinha no zero ou pelo link "Começar agora"); espiar a sala não conta como `abriu`. Liga e desliga por webinário. Proteções: campo-isca, tempo mínimo assinado, 5 envios por IP a cada 10 minutos, formato de e-mail e
  WhatsApp.
- `/{slug}?id={código}`: aula. No computador, vídeo à esquerda e, no minuto da oferta, a oferta abre ao lado;
  no celular, logo abaixo do vídeo. Junto da oferta, botão de WhatsApp para dúvidas (se configurado). Abaixo: blocos de venda.
- `/{slug}/confirmado?id=`: confirmação do lembrete, com Google Agenda e arquivo .ics.
- `/{slug}/comprar?id=`: botão de compra. Registra `{slug}-clicou` e abre o checkout da Hotmart com nome, e-mail e
  telefone preenchidos e o código no `sck`. Depois do prazo da oferta, leva ao link do preço normal.
- `/{slug}/acesso`: quem perdeu o link digita o e-mail.

**No VTurb, desligue o botão (CTA) do player**: o botão de compra agora é o nosso, que sabe quem clicou.
Vale ligar o "Continue Watching" do VTurb, para quem sai no meio retomar de onde parou.

## Configurar a Leadlovers

1. Crie um campo dinâmico (ex.: `link_aula`). Em **Painel > Configurações**, o botão "Buscar campos dinâmicos"
   mostra o id dele. Salve o id ali.
2. Na automação de inscrição, adicione a ação **HttpPost** para
   `{APP_URL}/api/hooks/leadlovers/{LEADLOVERS_HOOK_SECRET}?webinar={slug}`
   (a URL pronta aparece na tela do webinário).
3. O app grava o link pessoal no campo dinâmico e aplica a tag `{slug}-link-pronto`. É essa tag que dispara a
   mensagem de boas-vindas com o campo `link_aula`.
4. Os outros marcos viram tags para os follow-ups: `{slug}-lembrete` (10 minutos antes do horário que a pessoa escolheu: use para
   mandar o link no WhatsApp), `-abriu`, `-play`, `-25`, `-50`, `-75`, `-100`, `-oferta`, `-clicou`, `-perguntou`,
   `-nao-abriu` (depois do prazo configurado sem abrir, contado a partir do lembrete se houver) e `-replay-abriu`.
   Aceite do WhatsApp por webinário: "caixa já marcada" (padrão; quem não quiser desmarca) ou "só aviso no formulário"
   (frase abaixo do botão, vale para todos os inscritos pela página). Quem aceitou recebe `{slug}-aceita-whatsapp` (junto com
   `link-pronto`) e `{slug}-lembrete-whatsapp` (junto com `lembrete`). Ligue as automações de WhatsApp nessas duas tags
   e as de e-mail em `link-pronto` e `lembrete`. Data e texto do aceite ficam gravados na inscrição.
6. Botão "tirar dúvida no WhatsApp" junto da oferta: aparece se o webinário tiver número de atendimento; quem clica
   ganha `{slug}-chamou-whatsapp`.
5. Quem se inscreve pela nossa página é criado na Leadlovers na máquina, sequência e nível informados no cadastro do
   webinário, com nome e WhatsApp.

Se a pessoa se inscrever de novo (depois de 10 minutos), o app gera um código novo, desativa o antigo (o link antigo
redireciona para o novo) e remove as tags antigas desse webinário antes de aplicar `link-pronto` de novo.

Link reserva, sem campo dinâmico: `{APP_URL}/{slug}/entrar?e=*|EMAIL|*`.

### Testar a inscrição no local

A Leadlovers não alcança o seu Mac, então simule o HttpPost (use o seu próprio e-mail: a tag vai de verdade para a
Leadlovers e dispara a automação):

```bash
curl -X POST "http://localhost:3000/api/hooks/leadlovers/SEU_SEGREDO?webinar=SLUG" \
  -d "email=seu@email.com" -d "nome=Marco"
```

A resposta traz o link pessoal. Em **Painel > Integrações** dá para ver cada envio para a Leadlovers e reenviar
os que falharam.

## Painel (`/admin`)

- **Webinários**: criar, editar, duplicar, pré-visualizar (aula e replay, sem gravar nada).
  Para ativar, o sistema exige embed válido do VTurb, duração, link de checkout e minuto da oferta dentro do vídeo.
- **Resultados**: funil por marco, tabela por origem (UTM: inscritos, abriram, chegaram na oferta, clicaram),
  filtro por período e marco (inclui "chegou na oferta e não clicou"), exportação CSV para venda ativa e recuperação.
- **Integrações**: fila de envios para a Leadlovers (5 tentativas com espera crescente, depois alerta).
- **Alertas**: erros de página/API/rotina, HttpPost rejeitado, falha na Leadlovers, fila parada, player que não
  carregou. Alertas iguais em 1 hora são agrupados; com SMTP configurado, vão por e-mail.
- **Configurações**: id do campo dinâmico, endereço da aula, e-mail dos alertas.

## Produção (Coolify)

- Recurso PostgreSQL 18 no Coolify (com backup agendado) e uma aplicação a partir deste repositório usando o
  `Dockerfile`. As migrações rodam sozinhas na subida do app (testado em PostgreSQL 18.7).
- O `docker-compose.local.yml` do Mac continua em PostgreSQL 16 por enquanto: o volume local foi criado na 16 e não abre
  na 18 (e a imagem 18 guarda os dados em outro caminho). Para passar o Mac para a 18, exporte o webinário (JSON com
  inscritos), suba um volume novo na 18 e importe.
- Variáveis de ambiente: as mesmas do `.env.example`, com `DATABASE_URL` do Postgres do Coolify e
  `APP_URL=https://aula.universidadereiki.com`.
- Domínio `aula.universidadereiki.com` (DNS na Cloudflare apontando para o servidor) e health check em `/api/health`.
- Para testar a imagem igual à de produção no Mac: `docker compose -f docker-compose.local.yml --profile app up --build`. No Coolify, o app é criado com o build pack **Dockerfile** (não Docker Compose) e o PostgreSQL é um recurso separado; `DATABASE_URL` aponta para ele.

## Desenvolvimento

```bash
npm run typecheck
npm test                 # testes de unidade
npm run db:generate      # depois de mudar src/db/schema.ts
```

## Teste de WhatsApp da Leadlovers

`/admin/whatsapp` (menu "Teste WhatsApp"): lista os números da conta (`GET /zaplovers/numbers`), os templates aprovados do número escolhido e envia uma mensagem de teste (texto ou template) com `POST /zaplovers/sendmessage`, mostrando o pedido e a resposta crua (token sempre mascarado). Só chama a Leadlovers no clique. Serve para descobrir se a conta envia texto ou só template antes de usar no lembrete.

## WhatsApp enviado pelo app (boas-vindas e lembrete)

No cadastro do webinário, "WhatsApp enviado pelo app": número que envia, template aprovado de boas-vindas e de lembrete (lista de `GET /zaplovers/templates`, só `APPROVED`) e, para cada variável, de onde vem o valor (primeiro nome, nome, título, horário no fuso do aparelho da pessoa, link pessoal ou texto fixo). Variável do corpo `{{n}}` vai em `Fields` com a chave `"n"`; do cabeçalho de texto, `"header.n"` (formato documentado na API nova da Leadlovers; o sendmessage antigo não documenta as chaves). Templates com cabeçalho de mídia aparecem desabilitados. Botões aparecem no cadastro; botão de URL com `{{1}}` recebe o final do link pessoal (na Meta o começo do endereço é fixo): cadastre o botão como `https://aula.seudominio.com/{{1}}` e o app manda `{slug}?id={código}`. O painel avisa se o começo do botão não for o endereço do app (Configurações). O formato das variáveis de botão não está documentado: "lista" (`ButtonFields: [{"1": "valor"}]`, padrão) ou "campos" (`Fields["button.1"]`); descubra no Teste WhatsApp e grave lá o que funcionou.

- Boas-vindas: logo depois da inscrição, só para quem aceitou o WhatsApp.
- Lembrete: 10 minutos antes do horário escolhido, só para quem aceitou e ainda não abriu a aula; quem escolheu "Agora" não recebe. Se só conseguir sair depois do horário, não sai.
- Sem template escolhido, nada é enviado. Nunca duplica: a inscrição guarda quando cada mensagem saiu.
- Recusa da Leadlovers/Meta falha o job na hora (sem novas tentativas) com pedido e resposta em Integrações, e gera alerta. Sem resposta ou erro 5xx: tenta de novo.
- As tags `-aceita-whatsapp` e `-lembrete-whatsapp` continuam: não ligue automação de WhatsApp nelas se usar estes envios.

## Teste de e-mail por sequência (API nova da Leadlovers)

`/admin/email-sequencia` (menu "Teste e-mail"): verifica se o token vale na API nova (`api.leadlovers.com`, cabeçalho `x-api-token`; se não valer, use `LEADLOVERS_API_TOKEN`), busca o lead pelo e-mail, escolhe máquina, sequência e nível e, no clique, copia (`POST /leads/machine`, não tira de nenhuma máquina) ou move dentro da mesma máquina (`POST /leads/move`, troca a sequência ali). Mostra a hora de cada pedido, a resposta crua, o estado da ação (`GET /bulk-actions/:id`, citado na documentação mas fora da lista de rotas) e onde o lead está. Serve para medir o atraso antes de usar no lembrete por e-mail.

## Exportar e importar webinário (JSON)

- **Exportar**: no cadastro do webinário, "Exportar JSON". Baixa o cadastro completo. A caixa "Incluir inscritos e histórico" (desmarcada) acrescenta inscrições, pessoas (nome, e-mail, WhatsApp), marcos, aceite e UTM: o arquivo passa a ter dados pessoais. Tokens, senhas, configurações do servidor e fila de integrações nunca vão no arquivo.
- **Importar**: Webinários > "Importar JSON". Mostra um resumo antes de gravar. Se o endereço estiver livre, entra igual (mesmos links pessoais, para os links já enviados continuarem valendo). Se já existir, escolha "cópia" (`-copia`, rascunho, links novos) ou "substituir" (apaga o atual e os inscritos dele, com confirmação). Tudo numa transação: se algo falhar, nada é gravado.
- Importar não envia mensagem, não aplica tag e não agenda lembrete: lembretes pendentes e o "não abriu" ficam marcados como tratados. Pessoa que já existe no servidor mantém os dados de lá. Link pessoal já usado no servidor ganha código novo (o resumo avisa).
- Imagens: o arquivo guarda os endereços (capa, logo, foto, depoimentos), não as imagens; não há upload no sistema.
- O arquivo tem `format: "webinario-export"` e `version`; versão mais nova que a do sistema é recusada.

