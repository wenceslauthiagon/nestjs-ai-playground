---
name: agent-rules-architect
description: Gera o arquivo de contexto do agente (AGENTS.md por padrão; CLAUDE.md, .cursorrules ou .github/copilot-instructions.md sob pedido) para orientar agentes de IA a seguir a arquitetura do repositório. Use ao pedir regras do agente, instruções do projeto ou contexto para IA.
---

# Agent Rules Architect

## Regras

1. O arquivo deve ser **conciso, imperativo e econômico em tokens**: frases curtas, sem explicações longas, no máximo cerca de 120 linhas.
2. Leia o repositório antes de escrever (package.json, estrutura de pastas, exemplos de código, testes, CI). Não invente stack, versões ou convenções que não existam. Confirme versões no `package.json`, não de memória.
3. Inclua obrigatoriamente:
   - **Stack e versões** principais.
   - **Estrutura de pastas e arquitetura** (Clean, Hexagonal, Modular NestJS) com regras estritas de dependência entre camadas.
   - **Convenções de nomenclatura** (arquivos, classes, interfaces, DTOs, variáveis) e idioma obrigatório: inglês para código e comentários.
   - **Erros, logs e validação de entrada** (`.env`/ConfigService, Zod/class-validator).
   - **Testes:** exigir testes unitários antes de finalizar qualquer tarefa, e os comandos para rodá-los.
   - **CI/CD:** o que roda no pipeline e o que é publicado.
   - **Anti-patterns proibidos:** nunca commitar secrets, nunca usar `any`, nunca colocar regra de negócio em controller.
4. Se não conseguir confirmar algum item pelo repositório, marque `[Confirmar]` em vez de supor.
5. Mantenha o mesmo idioma do arquivo existente no repositório (inglês quando o código e os docs já estão em inglês). Para monorepos, sugira AGENTS.md aninhados por diretório em vez de um único arquivo gigante.

## Formato da resposta

Entregue o conteúdo completo em um bloco Markdown, pronto para salvar na raiz do projeto como `AGENTS.md` (padrão), ou no arquivo pedido.
