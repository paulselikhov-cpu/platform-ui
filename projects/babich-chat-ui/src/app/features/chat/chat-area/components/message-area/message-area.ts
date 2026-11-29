import { Component, computed, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MessageContextMenuService } from '../../services/message-context-menu.service';
import { EmojiParsePipe } from '../../../../../pipes/emoji-pars.pipe';
import { AuthService } from '../../../../../services/backend-services/base/auth.service';
import { MessageSelectionService } from '../../services/message-selection.service';
import { IReplyPreview } from '../../../../../models/messages/message.interface';

interface IMessageArea {
  id: number;
  avatarName: string;
  sender: string;
  timestamp: string;
  content: string;
  isDeleted: boolean;
  userId: number;
  isOnline: boolean;
  replyTo?: IReplyPreview | null;
  /** Начало группы того же автора: показываем аватар и ник. */
  isGroupStart?: boolean;
  /** Последнее сообщение группы: закругляем нижний уголок пузыря. */
  isGroupEnd?: boolean;
}

/**
 * Одно сообщение ленты — пузырь: свои справа, чужие слева.
 *
 * Сообщения одного автора подряд объединяются в группу (см.
 * `message-grouping.util`): у продолжений скрыты аватар и ник, отступ сверху
 * меньше. Разметка и стили одинаковы на десктопе и на мобиле — ширина пузыря
 * ограничена токеном `--bubble-max-width`.
 *
 * На тач-экранах долгое нажатие выбирает сообщение; desktop contextmenu
 * открывает меню действий.
 */
@Component({
  selector: 'app-message-area',
  imports: [EmojiParsePipe, DatePipe],
  templateUrl: './message-area.html',
  styleUrl: './message-area.scss',
})
export class MessageArea {
  msg = input.required<IMessageArea>();

  private authService = inject(AuthService);
  private messageContextMenuService = inject(MessageContextMenuService);
  readonly selectionService = inject(MessageSelectionService);

  /** Начало группы (по умолчанию каждое сообщение начинает группу). */
  readonly isGroupStart = computed(() => this.msg().isGroupStart ?? true);
  /** Последнее в группе: закругляем нижний уголок пузыря. */
  readonly isGroupEnd = computed(() => this.msg().isGroupEnd ?? true);

  /** Сообщение своё — пузырь справа, чужое — слева. */
  readonly isOwn = computed(() => {
    const currentUserId = this.authService.currentUser()?.userId;
    return currentUserId !== undefined && currentUserId === this.msg().userId;
  });

  // ─── контекстное меню ────────────────────────────────────────────────────

  /** Удержание для включения режима выбора на тач-экране, мс. */
  private readonly LONG_PRESS_MS = 500;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private touchInProgress = false;
  private longPressTriggered = false;

  onTouchStart(event: TouchEvent): void {
    const touch = event.touches[0];
    if (!touch) return;
    this.cancelLongPress();
    this.longPressTriggered = false;
    this.touchInProgress = true;

    this.longPressTimer = setTimeout(() => {
      this.longPressTimer = null;
      if (!this.touchInProgress) return;
      this.longPressTriggered = true;
      if (!this.selectionService.selectionMode()) {
        window.getSelection()?.removeAllRanges();
        this.selectionService.startSelection(this.msg().id);
      }
    }, this.LONG_PRESS_MS);
  }

  /** Движение пальца отменяет удержание — пользователь прокручивает ленту. */
  onTouchMove(): void {
    this.cancelLongPress();
  }

  onTouchEnd(): void {
    this.cancelLongPress();
  }

  onClick(): void {
    if (this.longPressTriggered || this.touchInProgress) return;
    if (this.selectionService.selectionMode()) {
      this.selectionService.toggleSelection(this.msg().id);
    }
  }

  private cancelLongPress(): void {
    if (this.longPressTimer != null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
    this.touchInProgress = false;
  }

  /** Контекстное меню мышью (десктоп). */
  onMessageContextMenu(event: MouseEvent, msgId: number, content: string, senderId: number | undefined): void {
    event.preventDefault();

    // На тач-устройствах меню заменяется режимом выделения.
    if (this.longPressTriggered || this.touchInProgress) return;

    const currentUser = this.authService.currentUser();
    const isOwn = senderId !== undefined && currentUser?.userId === senderId;

    this.messageContextMenuService.open(event.clientX, event.clientY, msgId, isOwn, content);
  }
}