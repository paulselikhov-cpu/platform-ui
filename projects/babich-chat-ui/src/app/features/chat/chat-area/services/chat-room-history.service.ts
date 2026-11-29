import { Injectable, inject, signal } from '@angular/core';
import { MessageUnreadTrackerService } from './message-unread-tracker.service';
import { IChatMessageResponse } from '../../../../models/messages/message.interface';
import { MessageService } from '../../../../services/backend-services/http/message.service';
import { sortMessagesChronologically } from '../utils/message-grouping.util';
import { isChatMessage } from '../../../../type-guards/chat-message.guard';
import { timeout } from 'rxjs';

const PAGE_SIZE = 50;
const HISTORY_REQUEST_TIMEOUT_MS = 30_000;
const MIN_REFRESH_INDICATOR_MS = 700;

@Injectable()
export class ChatRoomHistoryService {
  private readonly messageService = inject(MessageService);
  private readonly unreadTracker = inject(MessageUnreadTrackerService);

  /** Хранится в порядке "старые -> новые", как и нужно для рендера сверху вниз. */
  readonly history = signal<IChatMessageResponse[]>([]);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly refreshing = signal(false);
  readonly refreshError = signal(false);
  readonly hasMore = signal(true);
  readonly firstUnreadMessageId = signal<number | null>(null);
  readonly error = signal(false);

  private roomId: number | null = null;
  private characterId: number | null = null;
  private currentPage = 0;
  private requestId = 0;
  private refreshFinishTimer: ReturnType<typeof setTimeout> | null = null;

  load(roomId: number, characterId: number, onLoaded?: (hasUnread: boolean) => void): void {
    if (this.refreshFinishTimer != null) {
      clearTimeout(this.refreshFinishTimer);
      this.refreshFinishTimer = null;
    }
    const requestId = ++this.requestId;
    this.roomId = roomId;
    this.characterId = characterId;
    this.currentPage = 0;

    this.loading.set(true);
    this.loadingMore.set(false);
    this.refreshing.set(false);
    this.refreshError.set(false);
    this.history.set([]);
    this.error.set(false);
    this.firstUnreadMessageId.set(null);
    this.hasMore.set(true);

    this.messageService
      .getMessageHistory(roomId, characterId, 0, PAGE_SIZE)
      .pipe(timeout({ first: HISTORY_REQUEST_TIMEOUT_MS }))
      .subscribe({
        next: (response) => {
          if (requestId !== this.requestId) return;

          const ordered = sortMessagesChronologically(response.messages);

          this.history.set(ordered);
          this.firstUnreadMessageId.set(response.firstUnreadMessageId);
          this.hasMore.set(response.messages.length === PAGE_SIZE);
          this.loading.set(false);

          this.unreadTracker.setSnapshot(response.unreadCount);
          onLoaded?.(response.firstUnreadMessageId != null);
        },
        error: () => {
          if (requestId === this.requestId) {
            this.error.set(true);
            this.loading.set(false);
          }
        },
      });
  }

  /** Подгружает следующую (более старую) страницу и добавляет её в начало ленты. */
  loadMore(onPrepended?: (addedCount: number) => void): void {
    if (this.loadingMore() || this.refreshing() || !this.hasMore() || this.roomId == null || this.characterId == null) {
      return;
    }

    const nextPage = this.currentPage + 1;
    const requestId = this.requestId;
    const roomId = this.roomId;
    this.loadingMore.set(true);

    this.messageService.getMessageHistory(roomId, this.characterId, nextPage, PAGE_SIZE).subscribe({
      next: (response) => {
        if (requestId !== this.requestId || roomId !== this.roomId) return;

        this.currentPage = nextPage;
        this.hasMore.set(response.messages.length === PAGE_SIZE);

        if (response.messages.length > 0) {
          this.history.set(
            sortMessagesChronologically([...this.history(), ...response.messages]),
          );
        }

        this.loadingMore.set(false);
        onPrepended?.(response.messages.length);
      },
      error: () => {
        if (requestId === this.requestId && roomId === this.roomId) {
          this.loadingMore.set(false);
        }
      },
    });
  }

  /** Re-fetches the complete history after the user pulls down at its top. */
  refresh(onRefreshed?: () => void): void {
    if (
      this.loading() ||
      this.loadingMore() ||
      this.refreshing() ||
      this.roomId == null ||
      this.characterId == null
    ) {
      return;
    }

    const requestId = ++this.requestId;
    const roomId = this.roomId;
    const characterId = this.characterId;
    const startedAt = Date.now();
    const messages: IChatMessageResponse[] = [];
    this.refreshing.set(true);
    this.refreshError.set(false);

    const loadPage = (page: number): void => {
      this.messageService
        .getMessageHistory(roomId, characterId, page, PAGE_SIZE)
        .pipe(timeout({ first: HISTORY_REQUEST_TIMEOUT_MS }))
        .subscribe({
          next: (response) => {
            if (requestId !== this.requestId || roomId !== this.roomId) return;

            messages.push(...response.messages);
            if (page === 0) {
              this.firstUnreadMessageId.set(response.firstUnreadMessageId);
              this.unreadTracker.setSnapshot(response.unreadCount);
            }

            if (response.messages.length === PAGE_SIZE) {
              loadPage(page + 1);
              return;
            }

            this.currentPage = page;
            this.hasMore.set(false);
            this.history.set(
              sortMessagesChronologically(
                messages.filter(message => !isChatMessage(message) || !message.isDeleted),
              ),
            );
            this.error.set(false);
            onRefreshed?.();
            this.finishRefresh(requestId, startedAt);
          },
          error: () => {
            if (requestId === this.requestId && roomId === this.roomId) {
              this.refreshError.set(true);
              this.finishRefresh(requestId, startedAt);
            }
          },
        });
    };

    loadPage(0);
  }

  private finishRefresh(requestId: number, startedAt: number): void {
    const remaining = Math.max(0, MIN_REFRESH_INDICATOR_MS - (Date.now() - startedAt));
    const finish = (): void => {
      if (requestId !== this.requestId) return;
      this.refreshFinishTimer = null;
      this.refreshing.set(false);
    };

    if (remaining === 0) {
      finish();
      return;
    }
    this.refreshFinishTimer = setTimeout(finish, remaining);
  }
}