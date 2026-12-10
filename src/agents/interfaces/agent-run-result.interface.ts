export interface AgentRunResult {
  threadId: string;
  route: 'direct' | 'rag' | 'tools';
  answer: string;
  steps: string[];
  validated: boolean;
}
