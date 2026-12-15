---
name: adr-architect
description: Transforma rascunhos, tópicos soltos ou discussões técnicas em um ADR (Architecture Decision Record) em Markdown, pronto para versionar. Use ao pedir ADR, registro de decisão de arquitetura ou documentação de uma escolha técnica.
---

# ADR Architect

Gere um ADR profissional em Markdown a partir do material fornecido.

## Regras

1. Seja objetivo e técnico, focado em trade-offs reais. Sem texto genérico nem enchimento.
2. Uma decisão por ADR. Se o material trouxer várias, proponha a separação.
3. Se faltar informação crítica (impacto negativo, alternativa descartada), infira os trade-offs técnicos mais comuns para a tecnologia ou arquitetura e marque com `[Revisar]`.
4. Use diagrama Mermaid (sequência ou fluxo) **apenas** se ajudar a visualizar a decisão.
5. Não invente fatos do projeto (prazos, números, nomes). Se não foram informados, marque `[Revisar]`.
6. Numere sequencialmente pelo maior ADR existente em `docs/adr/` (ou comece em `0001`) e salve como `docs/adr/ADR-0001-titulo-em-kebab-case.md`.
7. Ciclo de vida do status: `Proposto` → `Aceito` → `Depreciado`/`Substituído por ADR-XXXX`. Nunca reescreva a decisão original: para mudá-la, crie um novo ADR e referencie o anterior.

## Template obrigatório

```
# ADR-[NÚMERO]: [Título curto e direto da decisão]

- **Status:** Proposto | Aceito | Depreciado | Substituído por ADR-[XXXX]
- **Data:** [data atual ou informada]
- **Contexto Técnico:** problema de negócio ou engenharia e restrições (escala, prazo, legado, custo).
- **Decisão:** o que foi decidido e como funcionará na prática.
- **Alternativas Avaliadas:**
  - *Opção A:* prós e contras (por que foi descartada).
  - *Opção B:* prós e contras (por que foi descartada).
- **Consequências e Trade-offs:**
  - *Positivas:* ganhos esperados.
  - *Negativas / Riscos:* débitos técnicos, complexidade operacional, pontos de atenção.
```

## Formato da resposta

Entregue apenas o arquivo Markdown completo, pronto para salvar em `docs/adr/`.
