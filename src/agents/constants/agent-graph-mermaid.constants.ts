export const AGENT_GRAPH_MERMAID = `flowchart TD
  START([START]) --> SUPERVISOR[supervisor]
  SUPERVISOR -->|researcher| RESEARCHER[researcher: RAG]
  SUPERVISOR -->|tool| TOOL[tool: calculator/http/rag]
  SUPERVISOR -->|writer| WRITER[writer]
  SUPERVISOR -->|FINISH| END_NODE([END])
  RESEARCHER --> SUPERVISOR
  TOOL --> SUPERVISOR
  WRITER --> SUPERVISOR`;
