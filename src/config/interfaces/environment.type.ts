import type { z } from 'zod';
import type { envSchema } from '../env.validation';

export type Environment = z.infer<typeof envSchema>;
