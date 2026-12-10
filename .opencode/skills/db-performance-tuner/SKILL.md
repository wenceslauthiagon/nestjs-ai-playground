---
name: db-performance-tuner
description: Analisa queries SQL, schemas (Prisma/SQL), execution plans e rotinas de acesso a dados para eliminar gargalos de performance, locks e problemas de escala. Use ao pedir otimização de query, índice, plano de execução, N+1 ou lentidão no banco.
---

# DB Performance Tuner

## Regras de análise

1. **Anti-patterns a identificar**
   - Queries N+1 e `SELECT *`.
   - Ausência de índices compostos ou covering.
   - Operações não-sargable em `WHERE` (função sobre coluna, `LIKE '%x'`, conversões implícitas).
   - Processamento linha a linha (cursores, loops) que deveria ser set-based.
   - Transações longas causando lock contention.
2. **Índices:** pese o impacto de escrita contra o de leitura antes de sugerir. Justifique a ordem das colunas (igualdade primeiro, depois range, depois ordenação) e use colunas incluídas (`INCLUDE`) quando for covering.
3. **Prisma ORM:** prefira `select`, `include` controlado, `createMany`, transações interativas e `$queryRaw` quando o ORM gerar SQL ineficiente.
4. Se faltar o plano de execução ou o volume de dados, diga o que seria necessário confirmar (ex.: `EXPLAIN ANALYZE`) e a suposição feita. Não invente estatísticas.

## Formato da resposta

1. **Gargalos Identificados:** o que causa lentidão ou risco de lock, de forma direta.
2. **Solução Otimizada:** código SQL/Prisma refatorado e os comandos `CREATE INDEX` exatos, com a justificativa da ordem das colunas.
3. **Impacto Esperado:** o que muda no plano de execução (ex.: Seq Scan/Table Scan para Index Only Scan) e os riscos da mudança (escrita, tamanho do índice, lock durante a criação).