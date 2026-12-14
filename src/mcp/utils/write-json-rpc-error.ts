import type { Response } from 'express';
import { JSON_RPC } from '../constants/json-rpc.constants';
import type { McpJsonRpcError } from '../interfaces/mcp-json-rpc-error.interface';

export function writeJsonRpcError(
  response: Response,
  status: number,
  error: McpJsonRpcError,
): void {
  if (response.headersSent) return;
  response.status(status).json({
    jsonrpc: JSON_RPC.version,
    error,
    id: null,
  });
}
