export const MCP_TOOL_SERVICE = Symbol('MCP_TOOL_SERVICE');
export const MCP_SERVER_REGISTRY = Symbol('MCP_SERVER_REGISTRY');

export const MCP_TOOL_NAMES = {
  chat: 'chat',
  ragSearch: 'rag_search',
  ragIngest: 'rag_ingest',
  runAgent: 'run_agent',
} as const;

export const MCP_RESOURCE_NAMES = {
  indexedDocuments: 'indexed-documents',
  documentsUri: 'rag://documents',
} as const;

export const MCP_CLIENT_PRINCIPALS = {
  apiKey: 'api-key-client',
  oauth: 'oauth-client',
} as const;

export const MCP_AUDIT_ERROR_CODES = {
  toolExecution: 'TOOL_EXECUTION_ERROR',
  unknown: 'UNKNOWN_ERROR',
} as const;

export const MCP_PROMPT_NAMES = {
  summarizeDocument: 'summarize-document',
  answerWithSources: 'answer-with-sources',
} as const;
