import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { MessagingService } from '../core/messaging.service';
import { UserProfile } from '../core/profile.service';
import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { IconComponent } from '../shared/icon/icon.component';
import { IconName } from '../shared/icon/icons';
import {
  CHAT_CATEGORY_LABELS,
  CHAT_CATEGORY_ORDER,
  ChatCategoryKey,
  ChatFilterKey,
  ChatMessage,
  chatCategoryFor,
  Conversation,
} from './messaging.model';

interface FilterOption {
  key: ChatFilterKey;
  label: string;
  shortLabel: string;
  icon: IconName;
  count: number;
}

interface ConversationGroup {
  key: ChatCategoryKey;
  label: string;
  conversations: Conversation[];
}

interface NewChatGroup {
  key: ChatCategoryKey;
  label: string;
  users: UserProfile[];
}

const POLL_MS = 12_000;
const ACTIVE_CHAT_KEY = 'teclook_active_chat';
const CHAT_FILTER_KEY = 'teclook_chat_filter';

@Component({
  selector: 'app-messaging',
  standalone: true,
  imports: [AppNavComponent, AppSidebarComponent, FormsModule, IconComponent],
  templateUrl: './messaging.component.html',
  styleUrl: './messaging.component.css',
})
export class MessagingComponent implements OnInit, OnDestroy {
  @ViewChild('thread') thread?: ElementRef<HTMLElement>;

  conversations: Conversation[] = [];
  messages: ChatMessage[] = [];
  activeId: string | null = null;
  filter: ChatFilterKey = 'todos';
  search = '';
  draft = '';

  loading = true;
  loadingMessages = false;
  sending = false;
  error = '';

  newChatOpen = false;
  newChatLoading = false;
  newChatUsers: UserProfile[] = [];
  newChatSearch = '';
  newChatError = '';
  startingId = '';

  private pollTimer: number | null = null;
  private messagesRequest = 0;

  readonly filters: { key: ChatFilterKey; label: string; shortLabel: string; icon: IconName }[] = [
    { key: 'todos', label: 'Todas las conversaciones', shortLabel: 'Todos', icon: 'chat' },
    { key: 'profesional', label: 'Profesionales', shortLabel: 'Profesionales', icon: 'briefcase' },
    { key: 'empresario', label: 'Empresarios', shortLabel: 'Empresarios', icon: 'store' },
    { key: 'emprendedor', label: 'Emprendedores', shortLabel: 'Emprendedores', icon: 'bulb' },
    { key: 'inversionista', label: 'Inversionistas', shortLabel: 'Inversionistas', icon: 'chart-bars' },
    { key: 'comunidad', label: 'Comunidad', shortLabel: 'Comunidad', icon: 'users' },
  ];

  constructor(
    private readonly messaging: MessagingService,
    private readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    const storedFilter = this.storedFilter();
    if (storedFilter && this.filters.some((item) => item.key === storedFilter)) {
      this.filter = storedFilter;
    }
    void this.loadConversations(true);
    this.pollTimer = window.setInterval(() => {
      if (!this.sending && !this.loadingMessages) {
        void this.refreshSilently();
      }
    }, POLL_MS);
  }

  ngOnDestroy(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  get activeConversation(): Conversation | null {
    if (!this.activeId) {
      return null;
    }
    return this.conversations.find((item) => item.id === this.activeId) ?? null;
  }

  get filterOptions(): FilterOption[] {
    return this.filters.map((item) => ({
      ...item,
      count:
        item.key === 'todos'
          ? this.conversations.length
          : this.conversations.filter((conversation) => conversation.category === item.key).length,
    }));
  }

  get visibleConversations(): Conversation[] {
    const query = this.search.trim().toLowerCase();
    return this.conversations.filter((conversation) => {
      if (this.filter !== 'todos' && conversation.category !== this.filter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        conversation.peer.displayName.toLowerCase().includes(query) ||
        conversation.peer.roleLabel.toLowerCase().includes(query) ||
        conversation.peer.sub.toLowerCase().includes(query) ||
        conversation.lastMessage.toLowerCase().includes(query)
      );
    });
  }

  /**
   * Agrupa la bandeja por categoría. Con "Todos" se muestran todos los grupos
   * por separado; al elegir una categoría solo queda ese grupo.
   */
  get conversationGroups(): ConversationGroup[] {
    if (this.filter !== 'todos') {
      const conversations = this.visibleConversations;
      if (!conversations.length) {
        return [];
      }
      return [
        {
          key: this.filter,
          label: CHAT_CATEGORY_LABELS[this.filter],
          conversations,
        },
      ];
    }

    return CHAT_CATEGORY_ORDER.map((key) => ({
      key,
      label: CHAT_CATEGORY_LABELS[key],
      conversations: this.visibleConversations.filter(
        (conversation) => conversation.category === key,
      ),
    })).filter((group) => group.conversations.length > 0);
  }

  get newChatGroups(): NewChatGroup[] {
    const query = this.newChatSearch.trim().toLowerCase();
    const users = this.newChatUsers.filter((user) => {
      if (!query) {
        return true;
      }
      return (
        user.displayName.toLowerCase().includes(query) ||
        (user.roleLabel ?? '').toLowerCase().includes(query) ||
        (user.sub ?? '').toLowerCase().includes(query)
      );
    });

    return CHAT_CATEGORY_ORDER.map((key) => ({
      key,
      label: CHAT_CATEGORY_LABELS[key],
      users: users.filter((user) => chatCategoryFor(user.role, user.roleLabel) === key),
    })).filter((group) => group.users.length > 0);
  }

  conversationTime(conversation: Conversation): string {
    if (!conversation.lastMessageAt) {
      return '';
    }
    const date = new Date(conversation.lastMessageAt);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Ayer';
    }
    return date.toLocaleDateString('es', { day: '2-digit', month: 'short' });
  }

  setFilter(filter: ChatFilterKey): void {
    this.filter = filter;
    try {
      localStorage.setItem(CHAT_FILTER_KEY, filter);
    } catch {
      // localStorage puede estar bloqueado; no es crítico.
    }
  }

  async loadConversations(selectFirst = false): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const conversations = await this.messaging.listConversations();
      this.conversations = conversations;
      if (this.activeId && !conversations.some((item) => item.id === this.activeId)) {
        this.activeId = null;
        this.messages = [];
        this.clearStoredChat();
      }
      if (selectFirst && !this.activeId && conversations.length) {
        const stored = this.storedChatId();
        const restored = stored ? conversations.find((item) => item.id === stored) : undefined;
        await this.select(restored ?? conversations[0]);
      }
    } catch (error) {
      this.error =
        error instanceof Error ? error.message : 'No pudimos cargar tus conversaciones.';
    } finally {
      this.loading = false;
    }
  }

  async select(conversation: Conversation): Promise<void> {
    if (this.activeId === conversation.id && this.messages.length) {
      this.markRead(conversation);
      return;
    }

    const request = ++this.messagesRequest;
    this.activeId = conversation.id;
    this.storeChat(conversation.id);
    this.messages = [];
    this.draft = '';
    this.loadingMessages = true;
    this.error = '';

    try {
      const messages = await this.messaging.messages(conversation.id);
      if (request !== this.messagesRequest || this.activeId !== conversation.id) {
        return;
      }
      this.messages = messages;
      this.markRead(conversation);
      this.scrollToBottom();
    } catch (error) {
      if (request === this.messagesRequest) {
        this.error = error instanceof Error ? error.message : 'No pudimos cargar los mensajes.';
      }
    } finally {
      if (request === this.messagesRequest) {
        this.loadingMessages = false;
      }
    }
  }

  async send(): Promise<void> {
    const conversation = this.activeConversation;
    const body = this.draft.trim();
    if (!conversation || !body || this.sending) {
      return;
    }

    this.sending = true;
    this.error = '';
    try {
      const message = await this.messaging.send(conversation.id, body);
      if (this.activeId === conversation.id) {
        this.messages = [...this.messages, message];
        this.scrollToBottom();
      }
      conversation.lastMessage = message.body;
      conversation.lastMessageAt = message.createdAt;
      conversation.lastMessageSenderId = message.senderId;
      conversation.unread = 0;
      this.sortConversations();
      this.draft = '';
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'No pudimos enviar el mensaje.';
    } finally {
      this.sending = false;
    }
  }

  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.send();
    }
  }

  openNewChat(): void {
    this.newChatOpen = true;
    this.newChatError = '';
    this.newChatSearch = '';
    if (!this.newChatUsers.length) {
      void this.loadNewChatUsers();
    }
  }

  closeNewChat(): void {
    this.newChatOpen = false;
    this.startingId = '';
  }

  async loadNewChatUsers(): Promise<void> {
    this.newChatLoading = true;
    this.newChatError = '';
    try {
      this.newChatUsers = await this.auth.listUsers();
    } catch (error) {
      this.newChatError =
        error instanceof Error ? error.message : 'No pudimos cargar la red de personas.';
    } finally {
      this.newChatLoading = false;
    }
  }

  async startChat(user: UserProfile): Promise<void> {
    if (!user.id || this.startingId) {
      return;
    }

    this.startingId = user.id;
    this.newChatError = '';
    try {
      const conversation = await this.messaging.start(user.id);
      this.newChatOpen = false;
      this.filter = 'todos';
      this.search = '';
      const index = this.conversations.findIndex((item) => item.id === conversation.id);
      if (index >= 0) {
        this.conversations[index] = conversation;
      } else {
        this.conversations = [conversation, ...this.conversations];
      }
      this.activeId = null;
      await this.select(conversation);
    } catch (error) {
      this.newChatError =
        error instanceof Error ? error.message : 'No pudimos iniciar la conversación.';
    } finally {
      this.startingId = '';
    }
  }

  private async refreshSilently(): Promise<void> {
    try {
      const conversations = await this.messaging.listConversations();
      this.conversations = conversations;

      const active = this.activeId
        ? conversations.find((item) => item.id === this.activeId)
        : null;
      if (active) {
        const messages = await this.messaging.messages(active.id);
        this.markRead(active);
        if (this.activeId === active.id && messages.length !== this.messages.length) {
          this.messages = messages;
          this.scrollToBottom();
        }
      }
    } catch {
      // La actualización automática no debe mostrar errores en pantalla.
    }
  }

  private markRead(conversation: Conversation): void {
    if (conversation.unread <= 0) {
      return;
    }
    const unread = conversation.unread;
    conversation.unread = 0;
    this.messaging.unread.update((total) => Math.max(0, total - unread));
  }

  private storedChatId(): string {
    try {
      return localStorage.getItem(ACTIVE_CHAT_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private storeChat(id: string): void {
    try {
      localStorage.setItem(ACTIVE_CHAT_KEY, id);
    } catch {
      // localStorage puede estar bloqueado; no es crítico.
    }
  }

  private clearStoredChat(): void {
    try {
      localStorage.removeItem(ACTIVE_CHAT_KEY);
    } catch {
      // localStorage puede estar bloqueado; no es crítico.
    }
  }

  private storedFilter(): ChatFilterKey | null {
    try {
      const value = localStorage.getItem(CHAT_FILTER_KEY);
      return (value as ChatFilterKey | null) ?? null;
    } catch {
      return null;
    }
  }

  private sortConversations(): void {
    this.conversations = [...this.conversations].sort(
      (a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0),
    );
  }

  private scrollToBottom(): void {
    window.setTimeout(() => {
      const element = this.thread?.nativeElement;
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    });
  }
}
