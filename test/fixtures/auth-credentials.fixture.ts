import { envSchema } from '../../src/config/env.validation';

const ENV_DEFAULTS = envSchema.parse({});

export const TEST_CREDENTIALS = {
  username: ENV_DEFAULTS.AUTH_USER_USERNAME,
  password: ENV_DEFAULTS.AUTH_USER_PASSWORD,
} as const;
