export const AUTH = {
  routes: {
    login: '/auth/login',
  },
  jwt: {
    issuer: 'nestjs-ai-playground',
    algorithm: 'HS256',
  },
  tokenType: 'Bearer',
} as const;
