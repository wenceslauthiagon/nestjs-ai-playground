import { CHAT_PROVIDERS } from '../constants/chat-providers.constants';

export type ChatProvider = (typeof CHAT_PROVIDERS)[number];
