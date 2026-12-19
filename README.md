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
docker compose up -d db           # sobe o Postgres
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

## Configurar a Leadlovers

1. Crie um campo dinâmico (ex.: `link_aula`). Em **Painel > Configurações**, o botão "Buscar campos dinâmicos"
   mostra o id dele. Salve o id ali.
2. Na automação de inscrição, adicione a ação **HttpPost** para
   `{APP_URL}/api/hooks/leadlovers/{LEADLOVERS_HOOK_SECRET}?webinar={slug}`
   (a URL pronta aparece na tela do webinário).
3. O app grava o link pessoal no campo dinâmico e aplica a tag `{slug}-link-pronto`. É essa tag que dispara a
   mensagem de boas-vindas com o campo `link_aula`.
4. Os outros marcos viram tags para os follow-ups: `{slug}-abriu`, `-play`, `-25`, `-50`, `-75`, `-100`, `-oferta`,
   `-nao-abriu` (depois do prazo configurado sem abrir) e `-replay-abriu`.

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
- **Resultados**: funil por marco, filtro por período e marco, exportação CSV (nome, e-mail, telefone, webinário,
  inscrição, % assistido, chegou na oferta, último acesso) para venda ativa e recuperação.
- **Integrações**: fila de envios para a Leadlovers (5 tentativas com espera crescente, depois alerta).
- **Alertas**: erros de página/API/rotina, HttpPost rejeitado, falha na Leadlovers, fila parada, player que não
  carregou. Alertas iguais em 1 hora são agrupados; com SMTP configurado, vão por e-mail.
- **Configurações**: id do campo dinâmico, endereço da aula, e-mail dos alertas.

## Produção (Coolify)

- Recurso PostgreSQL 16 no Coolify (com backup agendado) e uma aplicação a partir deste repositório usando o
  `Dockerfile`.
- Variáveis de ambiente: as mesmas do `.env.example`, com `DATABASE_URL` do Postgres do Coolify e
  `APP_URL=https://aula.universidadereiki.com`.
- Domínio `aula.universidadereiki.com` (DNS na Cloudflare apontando para o servidor) e health check em `/api/health`.
- Para testar a imagem igual à de produção no Mac: `docker compose --profile app up --build`.

## Desenvolvimento

```bash
npm run typecheck
npm test                 # testes de unidade
npm run db:generate      # depois de mudar src/db/schema.ts
```
