# 🚀 Thiago Wenceslau - Full-Stack Developer Console (100% TypeScript)

> **Desenvolvedor Backend Sênior** | **Engenharia de Software & Arquitetura de Sistemas**  
> *TypeScript 5 · Node.js 22 · NestJS 11 · LangChain · LangGraph · RAG · Clean Architecture*

[![TypeScript](https://img.shields.io/badge/TypeScript-100%25%20Pure%20TS-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v22+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-Modular%20Architecture-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![LangChain](https://img.shields.io/badge/LangChain-Orchestration-black?style=for-the-badge)](https://js.langchain.com/)
[![SOLID](https://img.shields.io/badge/SOLID-Strict%20Principles-green?style=for-the-badge)](https://en.wikipedia.org/wiki/SOLID)

---

## 🧭 Visão do Projeto

**NestJS AI Playground**, mantido por **Thiago Camilo Nonato Wenceslau**, é um playground modular para IA generativa em TypeScript. O projeto integra provedores LLM, streaming SSE, histórico por sessão, RAG com Qdrant, agentes LangGraph, tools e documentação Swagger.

---

## 🏛️ Arquitetura e Princípios Aplicados

O código segue separação por features, Injeção de Dependências e contratos abstratos.

| Princípio | Implementação |
|:---|:---|
| **SRP** | Controllers HTTP, services de casos de uso, providers LLM e adapters de vector store possuem responsabilidades distintas. |
| **OCP** | Novos provedores podem ser adicionados implementando `LlmProvider`, sem alterar consumidores. |
| **LSP** | Implementações de vector store podem substituir o Qdrant através da interface `RagVectorStore`. |
| **ISP** | Interfaces pequenas para providers LLM, vector stores e serviços de chat. |
| **DIP** | Controllers e services dependem de abstrações e token de DI, não de SDKs específicos. |

### Módulos

```text
src/
├── auth/              # Login com usuário padrão e JWT (1h)
├── ai/                # API legado /ai/generate + guardrails de prompt
├── llm/               # LangChain, providers, retries e endpoint /chat
├── rag/               # Chunking, ingestão, consulta e Qdrant
├── agents/            # Grafo supervisor multiagente e endpoint /agents
├── mcp/               # MCP Streamable HTTP, stdio, OAuth e tools
├── database/          # PostgreSQL compartilhado e lifecycle do pool
├── config/            # Validação Zod do ambiente
├── health/            # Healthcheck /health
└── common/            # Filtro de exceções, guards e tratamento de erros
```

---

## 🤖 Provedores LLM

| Provider | Chat | Embeddings |
|:---|:---:|:---:|
| Gemini | ✅ | ✅ |
| OpenAI / compatível | ✅ | ✅ |
| Anthropic | ✅ | — |
| Ollama | ✅ | ✅ |
| NVIDIA API Catalog | ✅ | ✅ |

A seleção ocorre pela variável `AI_PROVIDER`. O provider NVIDIA usa API compatível com OpenAI e suporta duas chaves separadas:

- `NVIDIA_API_KEY_PRIMARY`
- `NVIDIA_API_KEY_SECONDARY`

A chave secundária é usada como fallback somente quando a chave primária não está configurada.

---

## 📂 Estrutura Atual

```text
nestjs-ai-playground/
├── src/
│   ├── ai/
│   ├── agents/
│   │   ├── dto/
│   │   ├── agent-tools.service.ts
│   │   ├── agents.controller.ts
│   │   ├── agents.module.ts
│   │   └── agents.service.ts
│   ├── llm/
│   │   ├── dto/
│   │   └── provider/
│   ├── rag/
│   │   ├── dto/
│   │   ├── qdrant-rag-vector-store.ts
│   │   └── rag.service.ts
│   ├── config/
│   ├── common/filters/
│   ├── app.module.ts
│   └── main.ts
├── test/
├── docker-compose.yml
├── package.json
└── README.md
```

---

## ⚙️ Instalação

```powershell
npm install
Copy-Item .env.example .env
```

Preencha somente as variáveis necessárias no `.env` local. Nunca comite credenciais.

### Subir o vector store

```powershell
docker compose up -d qdrant
```

Para persistir checkpoints, catálogo RAG e auditoria MCP, configure as variáveis PostgreSQL no `.env` e inicie ambos:

```powershell
docker compose up -d postgres qdrant
```

- Qdrant REST: `http://localhost:6333`
- Dashboard: `http://localhost:6333/dashboard`
- Swagger: `http://localhost:3000/docs`

### Executar em desenvolvimento

```powershell
npm run start:dev
```

---

## 🔐 Variáveis Principais

| Variável | Padrão | Descrição |
|:---|:---|:---|
| `AI_PROVIDER` | `gemini` | Gemini, OpenAI, Anthropic, Ollama ou NVIDIA |
| `GEMINI_API_KEY` | — | API key do Gemini |
| `OPENAI_API_KEY` | — | API key da OpenAI |
| `ANTHROPIC_API_KEY` | — | API key da Anthropic |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Endpoint Ollama |
| `NVIDIA_API_KEY_PRIMARY` | — | Chave NVIDIA principal |
| `NVIDIA_API_KEY_SECONDARY` | — | Chave NVIDIA secundária |
| `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` | Endpoint NVIDIA compatível |
| `NVIDIA_MODEL` | `meta/llama-3.3-70b-instruct` | Modelo de chat NVIDIA |
| `RAG_EMBEDDING_PROVIDER` | `gemini` | Provider usado para embeddings |
| `QDRANT_URL` | `http://localhost:6333` | Endpoint do Qdrant |
| `RAG_COLLECTION_NAME` | `documents` | Coleção de chunks |
| `RAG_CHUNK_SIZE` | `1000` | Tamanho dos chunks |
| `RAG_CHUNK_OVERLAP` | `150` | Sobreposição |
| `RAG_TOP_K` | `4` | Chunks recuperados |
| `RAG_MIN_SCORE` | `0` | Score mínimo para manter um trecho |
| `RAG_RERANK_VECTOR_WEIGHT` | `0.5` | Peso do score vetorial no rerank |
| `RAG_MAX_FILE_SIZE_MB` | `10` | Limite de upload |
| `AUTH_USER_USERNAME` | `admin` | Usuário do login padrão |
| `AUTH_USER_PASSWORD` | `admin123` | Senha do login padrão |
| `AUTH_JWT_SECRET` | valor de dev | Segredo de assinatura do JWT (mín. 32 chars) |
| `AUTH_JWT_EXPIRES_IN` | `1h` | Expiração do token emitido |
| `HTTP_RATE_LIMIT_MAX` | `120` | Requisições por janela e endereço |
| `HTTP_RATE_LIMIT_WINDOW_MS` | `60000` | Tamanho da janela do rate limit |
| `LLM_MAX_RETRIES` | `2` | Tentativas extras em falhas transitórias |
| `LLM_RETRY_BASE_DELAY_MS` | `250` | Base do backoff exponencial |
| `LLM_TIMEOUT_MS` | `60000` | Timeout por chamada ao provider |
| `CHAT_HISTORY_MAX_SESSIONS` | `1000` | Sessões mantidas em memória (LRU) |
| `AGENT_MAX_ITERATIONS` | `4` | Limite de iterações do supervisor multiagente |
| `AGENT_HISTORY_WINDOW` | `12` | Janela de histórico enviada ao modelo |
| `GUARDRAIL_MAX_INPUT_CHARS` | `8000` | Tamanho máximo aceito de prompt |
| `HEALTH_MAX_HEAP_MB` | `512` | Limite de heap antes de degradar |
| `HEALTH_DATABASE_TIMEOUT_MS` | `3000` | Timeout do probe de PostgreSQL |
| `HEALTH_VECTOR_STORE_TIMEOUT_MS` | `3000` | Timeout do probe do Qdrant |
| `LOG_LEVEL` | — | Níveis do logger Nest (`error,warn,log,debug,verbose`) |
| `LANGSMITH_TRACING` | `false` | Habilita tracing LangSmith |
| `LANGSMITH_API_KEY` | — | Chave do LangSmith |
| `LANGSMITH_PROJECT` | `nestjs-ai-playground` | Projeto de tracing |

Rotas públicas: `/auth/login`, `/health*` e `/docs`.

### Autenticação

A autenticação é feita com o usuário padrão configurado em `AUTH_USER_USERNAME`/`AUTH_USER_PASSWORD` (no `.env.example` vêm `admin`/`admin123` para facilitar o primeiro teste). O login emite um **JWT com expiração de 1h** (`AUTH_JWT_EXPIRES_IN`), assinado com `AUTH_JWT_SECRET`.

```powershell
# 1) Login
$token = (curl -X POST http://localhost:3000/auth/login `
  -H "Content-Type: application/json" `
  -d '{"username":"admin","password":"admin123"}' | ConvertFrom-Json).accessToken

# 2) Uso do token
curl -X POST http://localhost:3000/chat `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json" `
  -d '{"prompt":"Olá"}'
```

Resposta do login: `{ "accessToken": "...", "tokenType": "Bearer", "expiresIn": "1h" }`. O Swagger em `/docs` reflete o esquema `bearer` e cada endpoint protegido exibe o cadeado. **Troque o usuário, a senha e o segredo em qualquer ambiente real.** O MCP tem autenticação própria (`MCP_API_KEY` ou OAuth via JWKS externo), documentada na seção MCP.

---

## 💬 Chat LLM

### Resposta não-streaming

```powershell
curl -X POST http://localhost:3000/chat `
  -H "Content-Type: application/json" `
  -d '{"prompt":"Explique RAG","provider":"nvidia","sessionId":"demo"}'
```

### Streaming SSE

```powershell
curl -N -X POST http://localhost:3000/chat `
  -H "Content-Type: application/json" `
  -d '{"prompt":"Liste três vantagens de RAG","provider":"nvidia","sessionId":"demo","stream":true}'
```

Eventos SSE: `session`, `message`, `done` e `error`.

### API legado

```powershell
curl -X POST http://localhost:3000/ai/generate `
  -H "Content-Type: application/json" `
  -d '{"prompt":"Resuma o projeto","provider":"nvidia"}'
```

---

## 📚 RAG

### Ingerir documento

```powershell
curl -X POST http://localhost:3000/rag/documents `
  -F "file=@./documento.pdf"
```

Formatos suportados: PDF, TXT e MD.

### Consultar fontes

```powershell
curl -X POST http://localhost:3000/rag/query `
  -H "Content-Type: application/json" `
  -d '{"question":"Qual é a política descrita nos documentos?","topK":4,"provider":"nvidia"}'
```

A resposta contém `answer` e `sources`, com documento, trecho, índice e score.

### Listar documentos

```powershell
curl http://localhost:3000/rag/documents
```

### Remover documento

```powershell
curl -X DELETE http://localhost:3000/rag/documents/{documentId}
```

---

## 🕸️ LangGraph Agents

O grafo usa estado tipado e checkpointer por `thread_id`: `PostgresSaver` quando `DATABASE_URL` está configurada, com `MemorySaver` como fallback local. O runtime é multiagente, com decisões tomadas pelo modelo via `bindTools`.

```text
START -> supervisor -> { researcher | tool | writer }
             ^                         |         |
             |                         v         v
             +--------------------- writer <- tool
                                       |
                                      END (fim antecipado)
```

Nós:

- `supervisor`: escolhe o próximo agente ou finaliza, usando decisão estruturada do LLM.
- `researcher`: consulta o RAG e produz evidências.
- `tool`: executa tools registradas (calculadora, busca, HTTP público).
- `writer`: redige a resposta final e transmite tokens via SSE.

O histórico da conversa é limpo por janela (`HISTORY_WINDOW`) e há um teto de iterações (`MAX_ITERATIONS`) com finalização antecipada para evitar loops.

### Executar agente

```powershell
curl -X POST http://localhost:3000/agents/run `
  -H "Content-Type: application/json" `
  -d '{"input":"Pesquise nos documentos e resuma os pontos principais","threadId":"thread-demo","provider":"nvidia"}'
```

### Executar com streaming

```powershell
curl -N -X POST http://localhost:3000/agents/run `
  -H "Content-Type: application/json" `
  -d '{"input":"Calcule 42 * 3","threadId":"thread-demo","provider":"nvidia","stream":true}'
```

Eventos SSE: `step` (mudanças de nó), `token` (delta do writer), `done` e `error`.

### Diagrama Mermaid

```powershell
curl http://localhost:3000/agents/graph
```

O grafo mantém memória por `threadId` durante a execução do processo. Com `DATABASE_URL` configurada, o `PostgresSaver` persiste os checkpoints entre reinicializações; sem banco, o `MemorySaver` mantém apenas a memória local.

---

## 🌐 MCP — Model Context Protocol

O projeto expõe um servidor MCP oficial via `@modelcontextprotocol/sdk`.

A escolha pelo SDK oficial permite controle explícito dos transportes Streamable HTTP e stdio, registro tipado de tools/resources/prompts e integração direta com NestJS. O servidor utiliza Zod v4 para validar entradas.

### Transportes

| Variável | Padrão | Descrição |
|:---|:---|:---|
| `MCP_ENABLED` | `true` | Habilita o servidor MCP |
| `MCP_HTTP_PATH` | `/mcp` | Caminho do Streamable HTTP |
| `MCP_API_KEY` | — | API key opcional via `Authorization: Bearer` |
| `MCP_TRANSPORT` | `http` | `http`, `stdio` ou `both` |
| `MCP_SERVER_NAME` | `nestjs-ai-playground` | Nome anunciado pelo servidor MCP |
| `MCP_SERVER_VERSION` | `1.0.0` | Versão anunciada pelo servidor MCP |

### Tools MCP

- `chat`: envia uma mensagem ao provider LLM.
- `rag_search`: recupera resposta e fontes dos documentos indexados.
- `rag_ingest`: ingere conteúdo textual no RAG.
- `run_agent`: executa o grafo LangGraph por `threadId`.

### Resources MCP

- `rag://documents`: lista os documentos indexados e seus metadados.

### Prompts MCP

- `summarize-document`: cria prompt estruturado para resumo.
- `answer-with-sources`: cria prompt para resposta fundamentada em evidências.

### Conexão Streamable HTTP

```powershell
curl -X POST http://localhost:3000/mcp `
  -H "Content-Type: application/json" `
  -H "Accept: application/json, text/event-stream" `
  -H "Authorization: Bearer SUA_API_KEY" `
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Quando `MCP_API_KEY` estiver vazio, o endpoint não exige autenticação. Em produção, configure uma chave forte e use HTTPS.

### Stdio

Para iniciar também o transporte padrão de entrada/saída:

```powershell
$env:MCP_TRANSPORT="stdio"
npm run start
```

### Configuração VS Code

```json
{
  "servers": {
    "nestjs-ai-playground": {
      "type": "http",
      "url": "http://localhost:3000/mcp",
      "headers": {
        "Authorization": "Bearer SUA_API_KEY"
      }
    }
  }
}
```

Use o MCP Inspector apontando para `http://localhost:3000/mcp` e selecione o transporte Streamable HTTP.

---

## 🧪 Testes

```powershell
npm test -- --runInBand   # unitários (test/unit, espelhando src/)
npm run test:e2e          # ponta a ponta (test/e2e)
npm run test:cov          # unitários com cobertura mínima de 100% de linhas
npm run build
npm run lint
```

- **Unitários:** `test/unit/**`, espelhando a estrutura de `src/`, com providers mockados.
- **E2E:** `test/e2e/**` sobe o `AppModule` completo com `test/e2e/support/create-e2e-app.ts`, que substitui Qdrant, PostgreSQL, LLM e checkpointer por mocks determinísticos, e `test/setup-e2e.ts`, que fixa `NODE_ENV=test`. Nenhum `.env` de teste é necessário: todas as variáveis têm default em `src/config/env.validation.ts` e os testes leem a configuração efetiva via `ConfigService`.
- **Contrato OpenAPI:** `test/e2e/openapi-examples.e2e-spec.ts` garante que toda resposta documentada no Swagger (sucesso e erro) tenha exemplo.

### Documentação Swagger

O documento OpenAPI é gerado no bootstrap (`src/main.ts`) e servido em `/docs`. Cada operação documenta os casos de sucesso (`200`/`201`, além do `204` sem corpo) e os erros reais da API (`400`, `401`, `404`, `413`, `429`, `500`, `503`) com exemplos de corpo. Quando dois erros diferentes compartilham o mesmo status (ex.: `503` do vector store e do provider LLM em `/rag/query`), o Swagger exibe exemplos nomeados para cada um.

O projeto possui Jest para unitários e e2e, Swagger em `/docs` e filtro global para padronizar erros HTTP.

### Tratamento de erros

O `ErrorHandlerService` centraliza nome, status, mensagem pública e logging. Erros HTTP preservam mensagens de domínio/validação; SQLSTATE PostgreSQL conhecidos são convertidos em respostas próprias; falhas de provider LLM retornam `503` com `LlmProviderUnavailable`. Exceções inesperadas não expõem a mensagem interna ao cliente. A resposta JSON mantém `statusCode`, `timestamp`, `path`, `message` e `error`.

Nomes, status e mensagens ficam centralizados em constantes de código (`src/common/constants/error-*`, `http-error-names`, `llm-upstream-error` e `postgres-error-responses`), sem configuração por `.env`. Detalhes SQL e stack traces ficam somente nos logs. Prisma não é usado neste projeto; o adapter trata os erros do driver PostgreSQL `pg`.

---

## 🗺️ Estado das Implementações

- ✅ Fase 1: Chat LangChain com streaming SSE
- ✅ Fase 2: RAG com chunking e Qdrant
- ✅ Fase 3: LangGraph, tools e checkpointer por thread
- ✅ Fase 4: MCP Streamable HTTP e stdio
- ✅ Fase 5: Grafo supervisor multiagente, memória conversacional e streaming de tokens
- ✅ Fase 6: Hardening de API (login JWT, rate limit, retries/timeout, LRU, guardrails, `/health`, Docker e CI)

### Próximos hardening items

- Reranking e filtros de metadados no RAG
- Suíte de avaliação contínua de respostas
- Cliente MCP de saída para consumir servidores externos
- Política de retenção e exportação dos eventos de auditoria
- Sincronização do catálogo documental após restauração de backup do Qdrant
- Testes de conformance MCP contra os clientes corporativos escolhidos

### Health, containers e CI

Probes disponíveis, sem exigir autenticação:

| Endpoint | Semântica | Dependências |
|:---|:---|:---|
| `GET /health` | Readiness completo | PostgreSQL, Qdrant, heap da aplicação |
| `GET /health/ready` | Alias de readiness | Idem |
| `GET /health/live` | Liveness do processo | Nenhuma chamada externa |

O readiness mede de verdade:

- `database`: executa `SELECT 1` com timeout e reporta conexões totais, idle e clientes aguardando. Sem `DATABASE_URL`, retorna `degraded` por usar fallback em memória.
- `vectorStore`: faz ping no Qdrant via `getCollections`, com timeout configurável.
- `memory`: compara o heap usado com `HEALTH_MAX_HEAP_MB`.

Resposta `200` para `up`/`degraded` e `503` quando qualquer check crítico fica `down`. O corpo inclui `status` agregado, `uptimeSeconds`, `timestamp` e o resultado individual com latência e mensagem.

O `Dockerfile` é multi-stage (`deps` → `build` → `runtime`), possui `HEALTHCHECK` apontando para `/health/live`. O workflow `.github/workflows/ci.yml` roda em push (`main`/`develop`/tags) e PRs com jobs paralelos de lint + build, testes unitários com cobertura (artefato publicado) e e2e; ao final, a imagem Docker é validada e publicada no GHCR em pushes (tags de branch, SHA, versão semântica e `latest` na branch padrão), sem push em PRs.

### Persistência distribuída e auditoria

Defina `DATABASE_URL` para ativar o `PostgresSaver` do LangGraph e persistência distribuída. A inicialização prepara as tabelas de checkpoint, `rag_documents`, `mcp_audit_events` e `mcp_rate_limits`. Sem `DATABASE_URL`, o app mantém fallback em memória para desenvolvimento; esse modo não é distribuído nem durável.

O catálogo RAG persiste `documentId`, nome, tipo, data de ingestão, quantidade de chunks e caracteres no PostgreSQL. O conteúdo vetorial permanece no Qdrant. Remover um documento remove seus vetores e o registro de catálogo. Documentos indexados antes da introdução do catálogo PostgreSQL devem ser reingeridos para preencher os metadados externos.

### OAuth MCP

O endpoint aceita JWT Bearer emitido por um authorization server externo. O servidor valida assinatura via JWKS remoto, `iss`, `aud` e os algoritmos explicitamente permitidos. O projeto não emite tokens nem implementa login/consentimento.

Para habilitar, configure `MCP_OAUTH_ENABLED=true`, `MCP_OAUTH_ISSUER`, `MCP_OAUTH_AUDIENCE`, `MCP_OAUTH_JWKS_URL` e `MCP_RESOURCE_URL`. A metadata do protected resource é publicada em `MCP_RESOURCE_METADATA_PATH`; credenciais inválidas recebem `WWW-Authenticate` com a URL de metadata. Não mantenha `MCP_API_KEY` junto ao modo OAuth como mecanismo paralelo.

### Rate limit e auditoria MCP

`MCP_RATE_LIMIT_MAX` e `MCP_RATE_LIMIT_WINDOW_MS` definem o limite por endereço remoto. Com PostgreSQL, os buckets são compartilhados entre réplicas; sem banco, o fallback é local ao processo. Em deployment atrás de proxy, configure a camada de rede para preservar corretamente o endereço remoto; o app não confia diretamente em `X-Forwarded-For`.

Cada tool call registra nome, outcome, duração, endereço remoto, principal validado e código de erro, sem guardar prompts, documentos, tokens ou conteúdo da resposta.

### Subir dependências com as configurações locais

Depois de preencher `POSTGRES_DB`, `POSTGRES_USER` e `POSTGRES_PASSWORD` em `.env`:

```powershell
docker compose up -d postgres qdrant
npm run start:dev
```
