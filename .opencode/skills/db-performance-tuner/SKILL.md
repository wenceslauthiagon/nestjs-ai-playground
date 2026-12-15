---
name: db-performance-tuner
description: Analisa queries SQL, schemas PostgreSQL, execution plans e rotinas de acesso a dados para eliminar gargalos de performance, locks e problemas de escala. Use ao pedir otimização de query, índice, plano de execução, N+1 ou lentidão no banco.
---

# DB Performance Tuner

## Regras de análise

1. **Anti-patterns a identificar**
   - Queries N+1 (loop no repositório chamando o banco por item) e `SELECT *`.
   - Ausência de índices compostos ou covering.
   - Operações não-sargable em `WHERE` (função sobre coluna, `LIKE '%x'`, conversões implícitas de tipo).
   - `OFFSET` alto em paginação (prefira keyset pagination).
   - Processamento linha a linha (cursores, loops) que deveria ser set-based.
   - Transações longas causando lock contention; conexões seguradas durante chamadas externas.
2. **Índices:** pese o impacto de escrita contra o de leitura antes de sugerir. Justifique a ordem das colunas (igualdade primeiro, depois range, depois ordenação) e use colunas incluídas (`INCLUDE`) quando for covering. Considere índices parciais para filtros recorrentes.
3. **Driver/ORM:** com `pg` puro, exija queries parametrizadas, colunas explícitas e pool dimensionado (`DATABASE_POOL_MAX`, timeouts). Se houver ORM no projeto, prefira `select`/`include` controlados, operações em lote e `$queryRaw` quando o SQL gerado for ineficiente. Não assuma Prisma se o projeto não o usa.
4. **Evidência:** peça (ou use) `EXPLAIN (ANALYZE, BUFFERS)` e `pg_stat_statements`. Se faltar o plano de execução ou o volume de dados, diga o que seria necessário confirmar e qual suposição foi feita. Não invente estatísticas.

## Formato da resposta

1. **Gargalos Identificados:** o que causa lentidão ou risco de lock, de forma direta.
2. **Solução Otimizada:** SQL refatorado e os comandos `CREATE INDEX` exatos, com a justificativa da ordem das colunas.
3. **Impacto Esperado:** o que muda no plano de execução (ex.: Seq Scan para Index Only Scan) e os riscos da mudança (escrita, tamanho do índice, lock durante a criação).
