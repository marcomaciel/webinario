# Modelos de WhatsApp (Meta) usados pelo app

Cadastrados na Meta pela Leadlovers e escolhidos no cadastro do webinário, na seção "WhatsApp enviado pelo app".

Configuração comum aos dois:

- Categoria: Utilidade > Padrão
- Idioma: Portuguese (BR)
- Tipo de variável: Número
- Rodapé: vazio
- Botão: Acessar site
  - Texto: `Entrar na aula`
  - URL: Dinâmica
  - URL do site: `https://aula.universidadereiki.com/`. A tela da Meta acrescenta o `{{1}}` sozinha, então não digite.
  - Amostra: `https://aula.universidadereiki.com/percepcao-energetica?id=ab12cd34`
  - O app envia só o final do link pessoal (`{slug}?id={código}`).

O nome do modelo não pode ser alterado depois de enviado à Meta.

## 1. Confirmação da inscrição (boas-vindas)

- Nome: `webinario_confirmacao_inscricao`
- Cabeçalho: `Confirmação da aula`
- Corpo:

```
Olá, {{1}}. Sua inscrição na aula "{{2}}" foi confirmada.

Horário escolhido: {{3}}

Use o botão abaixo para acessar a aula.
```

- Variáveis:

| Variável | No painel | Amostra |
| --- | --- | --- |
| `{{1}}` | Primeiro nome | Ana |
| `{{2}}` | Título da aula | Percepção Energética |
| `{{3}}` | Horário escolhido | hoje às 20:00 |

- Validade: 12 horas. O padrão de 10 minutos perderia quem está sem internet.

## 2. Lembrete da aula

- Nome: `webinario_lembrete_aula`
- Cabeçalho: `Lembrete da aula`
- Corpo:

```
Olá, {{1}}. A aula "{{2}}", na qual você se inscreveu, começa em 10 minutos.

Use o botão abaixo para acessar.
```

- Variáveis:

| Variável | No painel | Amostra |
| --- | --- | --- |
| `{{1}}` | Primeiro nome | Ana |
| `{{2}}` | Título da aula | Percepção Energética |

- Validade: desligada. Fica o padrão de 10 minutos, para o lembrete não chegar depois do início da aula.

**Atenção:** o texto diz "10 minutos" porque o lembrete sai 10 minutos antes do horário (`REMINDER_LEAD_MINUTES` em `src/lib/jobs.ts`). Mudar um exige mudar o outro: um modelo novo na Meta, já que o aprovado não pode ser editado à vontade.
