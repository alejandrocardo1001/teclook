/**
 * Modelos de la sección de mensajería.
 *
 * Cada conversación se clasifica según el perfil de la otra persona para que
 * los chats con profesionales, empresarios/emprendedores e inversionistas se
 * muestren por separado.
 */

export type ChatCategoryKey =
  | 'profesional'
  | 'empresario'
  | 'emprendedor'
  | 'inversionista'
  | 'comunidad';

export type ChatFilterKey = 'todos' | ChatCategoryKey;

export interface ChatPeer {
  id: string;
  displayName: string;
  role: string;
  roleLabel: string;
  sub: string;
  initials: string;
  headline?: string;
}

export interface Conversation {
  id: string;
  peer: ChatPeer;
  category: ChatCategoryKey;
  categoryLabel: string;
  lastMessage: string;
  lastMessageAt: number;
  lastMessageSenderId: string;
  unread: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  body: string;
  createdAt: number;
  time: string;
  own: boolean;
}

export const CHAT_CATEGORY_LABELS: Record<ChatCategoryKey, string> = {
  profesional: 'Profesionales',
  empresario: 'Empresarios',
  emprendedor: 'Emprendedores',
  inversionista: 'Inversionistas',
  comunidad: 'Comunidad',
};

export const CHAT_CATEGORY_ORDER: ChatCategoryKey[] = [
  'profesional',
  'empresario',
  'emprendedor',
  'inversionista',
  'comunidad',
];

/**
 * Misma regla que aplica el backend. Se usa para agrupar los usuarios al
 * iniciar una conversación nueva, antes de que exista el chat.
 */
export function chatCategoryFor(role = '', roleLabel = ''): ChatCategoryKey {
  const value = `${role} ${roleLabel}`.toLowerCase();

  if (/inversion|inversor|fondo/.test(value)) {
    return 'inversionista';
  }
  if (/empresari|empresa|business|corporativ|gerente|director|ceo/.test(value)) {
    return 'empresario';
  }
  if (/emprend|fundador|founder|startup/.test(value)) {
    return 'emprendedor';
  }
  if (/profesional|desarrollador|consultor|talento|freelance|especialista/.test(value)) {
    return 'profesional';
  }
  return 'comunidad';
}
