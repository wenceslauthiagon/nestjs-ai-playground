export const JSON_RPC = {
  version: '2.0',
  errors: {
    methodNotAllowed: { code: -32000, message: 'Method not allowed.' },
    internalError: { code: -32603, message: 'Internal server error' },
  },
} as const;
