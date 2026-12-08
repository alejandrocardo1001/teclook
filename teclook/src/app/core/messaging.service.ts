import { Injectable, signal } from '@angular/core';

import { ChatMessage, Conversation } from '../messaging/messaging.model';

const API_BASE = '/api';

interface ConversationsResponse {
  conversations?: Conversation[];
}

interface MessagesResponse {
  messages?: ChatMessage[];
}

interface ConversationResponse {
  conversation?: Conversation;
}

interface MessageResponse {
  message?: ChatMessage;
}

/**
 * Cliente de la API de mensajería.
 *
 * Contrato:
 * - GET  /api/conversations                      → { conversations }
 * - POST /api/conversations         { userId }    → { conversation }
 * - GET  /api/conversations/{id}/messages         → { messages }
 * - POST /api/conversations/{id}/messages { body }→ { message }
 *
 * La sesión viaja en una cookie HttpOnly, por eso todas las peticiones usan
 * `credentials: 'include'`.
 */
@Injectable({ providedIn: 'root' })
export class MessagingService {
  /** Total de mensajes sin leer, usado por el badge del menú lateral. */
  readonly unread = signal(0);

  async listConversations(): Promise<Conversation[]> {
    const data = await this.request<ConversationsResponse>('GET', '/conversations');
    const conversations = Array.isArray(data.conversations) ? data.conversations : [];
    this.unread.set(conversations.reduce((total, item) => total + (item.unread ?? 0), 0));
    return conversations;
  }

  async messages(conversationId: string): Promise<ChatMessage[]> {
    const data = await this.request<MessagesResponse>(
      'GET',
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
    );
    return Array.isArray(data.messages) ? data.messages : [];
  }

  async send(conversationId: string, body: string): Promise<ChatMessage> {
    const data = await this.request<MessageResponse>(
      'POST',
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { body },
    );
    if (!data.message) {
      throw new Error('El servidor no devolvió el mensaje enviado.');
    }
    return data.message;
  }

  async start(userId: string): Promise<Conversation> {
    const data = await this.request<ConversationResponse>('POST', '/conversations', { userId });
    if (!data.conversation) {
      throw new Error('El servidor no devolvió la conversación.');
    }
    return data.conversation;
  }

  /** Actualiza el contador global sin interrumpir la navegación. */
  async refreshUnread(): Promise<number> {
    try {
      await this.listConversations();
    } catch {
      // Sin sesión o sin conexión: el badge simplemente no se muestra.
    }
    return this.unread();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers:
        body === undefined
          ? { Accept: 'application/json' }
          : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(await this.errorMessage(response));
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async errorMessage(response: Response): Promise<string> {
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) {
        return data.error;
      }
    } catch {
      // respuesta sin JSON
    }
    if (response.status === 401) {
      return 'Inicia sesión para ver tus mensajes.';
    }
    return `La operación falló (${response.status}).`;
  }
}
