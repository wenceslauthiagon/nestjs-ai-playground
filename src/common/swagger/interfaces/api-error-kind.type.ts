import { API_ERROR_RESPONSES } from '../constants/api-error-responses.constants';

export type ApiErrorKind = keyof typeof API_ERROR_RESPONSES;
