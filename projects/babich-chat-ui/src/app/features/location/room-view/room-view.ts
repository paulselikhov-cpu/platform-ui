import { Component, computed, DestroyRef, effect, inject, input, Injector, signal, untracked, viewChild } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs/operators';
import { combineLatest, of } from 'rxjs';
import { ChatArea } from '../../chat/chat-area/chat-area';
import { MessageSelectionService } from '../../chat/chat-area/services/message-selection.service';
import { ILocation, IRoom } from '../../../models/location/location.interface';
import { OnlineTrackingService } from './services/online-tracking.service';
import { ChatWebSocketService } from '../../../services/backend-services/webSocket/chat-websocket.service';
import { LocationHeader } from '../../../shared/components/location-header/location-header';
import { resolveRoomActions } from './room-actions.factory';
import { RoomFeatureStore } from '../../room-feature/room-feature.store';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { DefaultTabsSet } from '../../../shared/default-components/default-tabs-set/default-tabs-set';
import type { DefaultTabsSetSize } from '../../../shared/default-components/default-tabs-set/default-tabs-set';
import { SwipeTabsDirective } from '../../../shared/directives/swipe-tabs.directive';

/**
 * Чат комнаты: шапка комнаты (имя, «печатает…», меню «⚡ Действия», статус
 * подключения) + лента сообщений. Если у комнаты есть фича (например,
 * торговая зона магазина), внизу появляется таб-бар с вкладками фичи.
 * chat-area остаётся смонтированным при переключении вкладок.
 */
@Component({
  selector: 'app-room-view',
  imports: [ChatArea, LocationHeader, NgComponentOutlet, DefaultTabsSet, SwipeTabsDirective],
  templateUrl: './room-view.html',
  styleUrl: './room-view.scss',
  standalone: true,
})
export class RoomView {
  readonly location = input.required<ILocation>();
  readonly selectedRoom = input.required<IRoom>();
  readonly size = input<DefaultTabsSetSize>('m');

  private readonly injector = inject(Injector);
  private readonly onlineTrackingService = inject(OnlineTrackingService);
  private readonly chatWebSocketService = inject(ChatWebSocketService);
  private readonly roomFeatureStore = inject(RoomFeatureStore);
  private readonly currentChatUserService = inject(CurrentChatUserService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly chatArea = viewChild(ChatArea);
  readonly messageSelection = inject(MessageSelectionService);

  /** ID текущего персонажа (из профиля пользователя в районе). */
  readonly characterId = computed(() => this.currentChatUserService.currentChatUser()?.id ?? 0);

  /** Активная вкладка: 'chat' или id вкладки фичи комнаты. */
  readonly activeTab = signal<'chat' | string>('chat');

  /** Вкладки фичи комнаты (без вкладки «Чат»). */
  readonly featureTabs = computed(() => {
    const feature = this.roomFeatureStore.activeFeature();
    return feature?.tabs?.filter((t) => (t.visible ? t.visible() : true)) ?? [];
  });

  /** Все вкладки для таб-бара. */
  readonly allTabs = computed(() => [
    { id: 'chat', label: 'Чат' },
    ...this.featureTabs().map((t) => ({ id: t.id, label: t.label })),
  ]);

  /** Показывать ли таб-бар (только если есть фича комнаты). */
  readonly showTabBar = computed(() => this.featureTabs().length > 0);

  /** Компонент активной вкладки фичи (или null для чата). */
  readonly activeTabComponent = computed(() => {
    if (this.activeTab() === 'chat') return null;
    const feature = this.roomFeatureStore.activeFeature();
    return feature?.tabs.find((t) => t.id === this.activeTab())?.component ?? null;
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.roomFeatureStore.release());

    effect(() => {
      const room = this.selectedRoom();
      const location = this.location();
      if (room && location) {
        this.activeTab.set('chat');
        untracked(() => {
          this.roomFeatureStore.acquire({
            room,
            location,
            injector: this.injector,
          });
        });
      }
    });
  }

  readonly connected = this.chatWebSocketService.connected;
  readonly typingUsers = this.chatWebSocketService.typingUsers;

  /** Текст «печатает…» для шапки (null — никто не печатает). */
  readonly typingText = computed<string | null>(() => {
    const users = this.typingUsers();
    if (users.size === 0) return null;
    if (users.size === 1) {
      return `${Array.from(users.values())[0] ?? ''} печатает...`;
    }
    return `${users.size} ${this.pluralizePeople(users.size)} печатают...`;
  });

  readonly statusText = computed(() => (this.connected() ? '● онлайн' : '○ подключение...'));

  /** Пункты меню «⚡ Действия» комнаты (сейчас — заглушка). */
  readonly menuItems = computed(() => resolveRoomActions(this.location(), this.selectedRoom()));

  canDeleteSelectedMessages(): boolean {
    return this.chatArea()?.canDeleteSelected() ?? false;
  }

  copySelectedMessages(showSuccessToast = true): void {
    this.chatArea()?.copySelection(showSuccessToast);
  }

  deleteSelectedMessages(): void {
    this.chatArea()?.deleteSelection();
  }

  replyToSelectedMessage(): void {
    this.chatArea()?.replyToSelection();
  }

  cancelMessageSelection(): void {
    this.messageSelection.clearSelection();
  }

  pluralizePeople(count: number): string {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod100 >= 11 && mod100 <= 14) return 'человек';
    if (mod10 === 1) return 'человек';
    if (mod10 >= 2 && mod10 <= 4) return 'человека';
    return 'человек';
  }

  readonly locationId = computed(() => this.location().id);

  readonly onlineState = toSignal(
    combineLatest([
      toObservable(this.locationId),
      toObservable(this.characterId),
    ]).pipe(
      switchMap(([id, characterId]) => characterId > 0
        ? this.onlineTrackingService.getPresence$(id, characterId)
        : of({ onlineIds: new Set<number>(), event: null })),
    ),
    { initialValue: null },
  );

  readonly onlineIds = computed(() => this.onlineState()?.onlineIds ?? new Set<number>());

  onTabsSwipe(direction: 'left' | 'right'): void {
    const tabs = this.allTabs();
    const currentIndex = tabs.findIndex((tab) => tab.id === this.activeTab());
    if (currentIndex < 0) return;

    const nextTab = tabs[currentIndex + (direction === 'left' ? 1 : -1)];
    if (nextTab) this.activeTab.set(nextTab.id);
  }

}
