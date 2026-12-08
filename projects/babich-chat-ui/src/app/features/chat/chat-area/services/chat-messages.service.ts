import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { ChatWebSocketService } from '../../../../services/backend-services/webSocket/chat-websocket.service';
import { MessageSelectionService } from './message-selection.service';
import { ChatRoomHistoryService } from './chat-room-history.service';
import { ContextMenuAction } from '../components/message-context-menu/message-context-menu';
import { IChatMessage, IChatMessageResponse, ISystemMessage } from '../../../../models/messages/message.interface';
import { isChatMessage, isSystemMessage } from '../../../../type-guards/chat-message.guard';
import { removeDeletedMessages } from '../utils/message-mutations.util';
import { MessageService } from '../../../../services/backend-services/http/message.service';
import { MessageService as ToastService } from '../../../../services/message.service';
import { CurrentChatUserService } from '../../../../services/current-chat-user.service';

/**
 * Объединяет историю (БД) и реалтайм-ленту (WS) в единые списки для шаблона
 * и владеет всеми мутациями сообщений: reply, delete (единичный/групповой),
 * copy, а также реактивной обработкой DELETE-broadcast от других клиентов.
 * Свой инстанс на комнату (providers у ChatArea).
 */
@Injectable()
export class ChatMessagesService {
  private readonly messageService = inject(MessageService);
  private readonly selectionService = inject(MessageSelectionService);
  private readonly websocket = inject(ChatWebSocketService);
  private readonly historyService = inject(ChatRoomHistoryService);
  private readonly toast = inject(ToastService);
  private readonly currentChatUserService = inject(CurrentChatUserService);

  readonly replyTo = signal<IChatMessage | null>(null);

  readonly allMessages = computed<IChatMessageResponse[]>(() => [
    ...this.historyService.history(),
    ...this.websocket.messages(),
  ].filter(message => !isChatMessage(message) || !message.isDeleted));

  readonly chatHistory = computed<IChatMessage[]>(() =>
    this.historyService.history().filter(isChatMessage).filter(message => !message.isDeleted),
  );

  readonly chatMessages = computed<IChatMessage[]>(() =>
    this.websocket.messages().filter(isChatMessage).filter(message => !message.isDeleted),
  );

  readonly systemMessages = computed<ISystemMessage[]>(() =>
    this.websocket.messages().filter(isSystemMessage),
  );

  constructor() {
    // DELETE-broadcast immediately removes the message from both data sources.
    effect(() => {
      const ids = this.websocket.deletedMessageIds();
      if (ids.size === 0) return;
      this.historyService.history.update(msgs => removeDeletedMessages(msgs, ids));
      this.websocket.messages.update(msgs => removeDeletedMessages(msgs, ids));
    });
  }

  onContextAction(action: ContextMenuAction): void {
    switch (action.type) {
      case 'reply':
        this.startReply(action.messageId);
        break;
      case 'delete':
        this.deleteSingle(action.messageId);
        break;
    }
  }

  startReply(messageId: number): void {
    const found = this.allMessages().filter(isChatMessage).find(m => m.id === messageId);
    if (found) this.replyTo.set(found);
  }

  cancelReply(): void {
    this.replyTo.set(null);
  }

  deleteSingle(messageId: number): void {
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;
    this.messageService.deleteMessage(messageId, characterId).subscribe({
      next: () => this.applyDeletion([messageId]),
      error: () => this.toast.error('Не удалось удалить сообщение'),
    });
  }

  deleteSelected(ids: number[]): void {
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;
    this.messageService.deleteMessages(ids, characterId).subscribe({
      next: () => {
        this.applyDeletion(ids);
        this.selectionService.clearSelection();
      },
      error: () => this.toast.error('Не удалось удалить выбранные сообщения'),
    });
  }

  async copySelected(ids: number[], showSuccessToast = true): Promise<void> {
    const text = this.allMessages()
      .filter(isChatMessage)
      .filter(m => ids.includes(m.id) && !m.isDeleted)
      .map(m => `${m.character.characterName}: ${m.content}`)
      .join('\n');

    if (!text) {
      this.toast.warning('Нет сообщений для копирования');
      return;
    }

    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = this.copyWithExecCommand(text);
    }

    if (!copied) {
      this.toast.error('Не удалось скопировать сообщения');
      return;
    }

    this.selectionService.clearSelection();
    if (showSuccessToast) this.toast.success('Скопировано');
  }

  private copyWithExecCommand(text: string): boolean {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '0';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    try {
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      textarea.remove();
    }
  }

  refreshHistory(): void {
    this.historyService.refresh(() => {
      const deletedIds = new Set(this.websocket.deletedMessageIds());
      for (const message of [...this.historyService.history(), ...this.websocket.messages()]) {
        if (isChatMessage(message) && message.isDeleted) deletedIds.add(message.id);
      }

      this.websocket.deletedMessageIds.set(new Set());
      this.historyService.history.update(messages =>
        removeDeletedMessages(messages, deletedIds),
      );
      this.websocket.messages.update(messages =>
        removeDeletedMessages(messages, deletedIds),
      );
    });
  }

  private applyDeletion(ids: number[]): void {
    const idSet = new Set(ids);
    this.websocket.deletedMessageIds.update(current => new Set([...current, ...idSet]));
    this.historyService.history.update(msgs => removeDeletedMessages(msgs, idSet));
    this.websocket.messages.update(msgs => removeDeletedMessages(msgs, idSet));
  }
}