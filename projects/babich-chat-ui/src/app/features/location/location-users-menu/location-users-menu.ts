import {
  Component,
  input,
  inject,
  signal,
  computed,
  viewChild,
  TemplateRef,
  ViewContainerRef,
  OnDestroy,
  effect,
} from '@angular/core';
import { Overlay, OverlayRef, ConnectedPosition } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { RoomGroup } from './models/location-users.menu.interface';
import { timeAgo } from './helpers/location-users-menu.helper';
import { ACCENT_PALETTE, PAGE_SIZE, SCROLL_THRESHOLD_PX, SEARCH_DEBOUNCE_MS } from './constants/location-users-menu.constant';
import { hashToIndex } from '../../../shared/utils/system.utils';
import { ILocationUser, UserPresenceFilter } from '../../../models/location-users/location-users.interface';
import { IPresenceEvent } from '../../../models/presence/presence.interface';
import { ILocation, IRoom } from '../../../models/location/location.interface';
import { LocationType } from '../../../models/location/location-type.enum';
import { LocationPresenceState } from '../room-view/services/online-tracking.service';
import { LocationUsersService } from '../../../services/backend-services/http/location-users.service';
import { DefaultTabsSet, DefaultTabOption } from '../../../shared/default-components/default-tabs-set/default-tabs-set';
import { DefaultInput } from '../../../shared/default-components/default-input/default-input.component';
import { UsersMenuTrigger } from '../../../shared/components/users-menu-trigger/users-menu-trigger';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';

@Component({
  selector: 'app-location-users-menu',
  imports: [DefaultTabsSet, DefaultInput, UsersMenuTrigger],
  templateUrl: './location-users-menu.html',
  styleUrl: './location-users-menu.scss',
})
export class LocationUsersMenu implements OnDestroy {
  readonly presenceFilterTabs: DefaultTabOption[] = [
    { id: 'all', label: 'Все' },
    { id: 'online', label: 'В сети' },
    { id: 'offline', label: 'Не в сети' },
  ];

  readonly location = input.required<ILocation>();
  readonly rooms = input.required<IRoom[]>();
  readonly onlineState = input.required<LocationPresenceState | null>();
  readonly triggerSize = input<'default' | 'mobile'>('default');

  //Общее
  private readonly locationUsersService = inject(LocationUsersService);
  private readonly overlay = inject(Overlay);
  private readonly currentChatUserService = inject(CurrentChatUserService);
  private readonly isOpen = signal(false);
  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  //Ref
  private readonly panelTemplate = viewChild.required<TemplateRef<unknown>>('panelTemplate');
  private readonly viewContainerRef = inject(ViewContainerRef);
  private overlayRef: OverlayRef | null = null;

  readonly presenceFilter = signal<UserPresenceFilter>('all');
  readonly searchQuery = signal('');
  readonly currentCharacterId = computed(
    () => this.currentChatUserService.currentChatUser()?.id ?? null,
  );
  readonly showTrigger = computed(() => {
    const location = this.location();
    return location.type !== LocationType.SYSTEM && location.memberRole !== 'SYSTEM';
  });

  //Онлайн-каунтер
  readonly onlineIds = computed(() => this.onlineState()?.onlineIds ?? new Set<number>());
  readonly onlineCountTotal = computed(() => {
    const ids = this.onlineIds();
    const currentCharacterId = this.currentCharacterId();
    return ids.size - (currentCharacterId != null && ids.has(currentCharacterId) ? 1 : 0);
  });

  //Накопленный список — пополняется по мере подгрузки страниц
  readonly loadedUsers = signal<ILocationUser[]>([]);
  readonly currentPage = signal(0);
  readonly hasMore = signal(true);
  readonly loading = signal(false);      // первая загрузка / смена фильтра-поиска
  readonly showLoadingIndicator = signal(false);
  readonly loadingMore = signal(false);  // подгрузка следующей страницы при скролле

  readonly collapsedRooms = signal<Set<number>>(new Set());

  // группировка по комнатам поверх уже загруженных страниц (не влияет на пагинацию с бэка)
  readonly visibleOnlineUsers = computed(() => {
    const currentCharacterId = this.currentCharacterId();
    return this.loadedUsers().filter(
      user => user.online && user.characterId !== currentCharacterId,
    );
  });
  readonly roomGroups = computed<RoomGroup[]>(() => {
    const groupsMap = new Map<number, RoomGroup>();
    for (const u of this.visibleOnlineUsers()) {
      if (u.roomId == null) continue;
      if (!groupsMap.has(u.roomId)) {
        groupsMap.set(u.roomId, {
          roomId: u.roomId,
          roomName: this.resolveRoomName(u.roomId, u.roomName) ?? `Комната #${u.roomId}`,
          users: [],
        });
      }
      groupsMap.get(u.roomId)!.users.push(u);
    }
    return Array.from(groupsMap.values()).sort((a, b) => a.roomName.localeCompare(b.roomName));
  });
  readonly offlineUsers = computed<ILocationUser[]>(() => {
    const currentCharacterId = this.currentCharacterId();
    return this.loadedUsers().filter(
      (user) => !user.online && user.characterId !== currentCharacterId,
    );
  });
  readonly isEmpty = computed(
    () => !this.loading() && this.roomGroups().length === 0 && this.offlineUsers().length === 0
  );

 constructor() {
    effect((onCleanup) => {
      if (!this.loading()) {
        this.showLoadingIndicator.set(false);
        return;
      }

      this.showLoadingIndicator.set(false);
      const timeoutId = setTimeout(() => this.showLoadingIndicator.set(true), 200);
      onCleanup(() => clearTimeout(timeoutId));
    });

    effect(() => {
      const state = this.onlineState();
      if (state?.event) {
        this.updateLocationUsersMenu(state.event);
      }
    });
  }

private updateLocationUsersMenu(event: IPresenceEvent) {
  this.loadedUsers.update(users => {
    const index = users.findIndex(u => u.characterId === event.characterId);
    if (index === -1) return users;

    const updated = [...users];
    const currentUser = updated[index];
    const roomId = event.online
      ? event.roomId
      : event.roomId ?? currentUser.roomId ?? this.roomIdFromName(currentUser.roomName);
    updated[index] = {
      ...currentUser,
      online: event.online,
      roomId,
      roomName: this.resolveRoomName(roomId, event.online ? null : currentUser.roomName),
      lastSeenAt: event.online ? null : new Date().toISOString(),
    };
    return updated;
  });
}

  private normalizeUser(user: ILocationUser): ILocationUser {
    const roomId = user.roomId ?? this.roomIdFromName(user.roomName);
    return {
      ...user,
      roomId,
      roomName: this.resolveRoomName(roomId, user.roomName),
    };
  }

  private roomIdFromName(roomName: string | null): number | null {
    const value = roomName?.trim();
    if (!value || !/^\d+$/.test(value)) return null;

    const roomId = Number(value);
    return Number.isSafeInteger(roomId) ? roomId : null;
  }

  private resolveRoomName(roomId: number | null, fallbackName: string | null = null): string | null {
    if (roomId != null) {
      const room = this.rooms().find((candidate) => candidate.id === roomId);
      if (room) return room.name;
    }

    const name = fallbackName?.trim();
    if (name && !/^\d+$/.test(name)) return name;
    return roomId == null ? null : `Комната #${roomId}`;
  }

  lastSeenMessage(user: ILocationUser): string {
    const roomName = this.resolveRoomName(
      user.roomId ?? this.roomIdFromName(user.roomName),
      user.roomName,
    );
    const time = this.formatLastSeen(user.lastSeenAt);
    if (!roomName) return time ? `Был в сети · ${time}` : 'Был в сети';

    const roomLabel = roomName.startsWith('#') || roomName.startsWith('Комната #')
      ? roomName
      : `#${roomName}`;
    return `Был в сети на ${roomLabel}${time ? ` · ${time}` : ''}`;
  }

  private openOverlay(trigger: HTMLElement) {
    this.resetAndLoad();

    const positions: ConnectedPosition[] = [
      { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
      { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
      { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
      { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
    ];

    const positionStrategy = this.triggerSize() === 'mobile'
      ? this.overlay.position().global().centerHorizontally()
        .top('calc(max(var(--mobile-safe-top), 24px) + 8px)')
      : this.overlay
        .position()
        .flexibleConnectedTo(trigger)
        .withPositions(positions)
        .withPush(true)
        .withViewportMargin(8);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      hasBackdrop: true,
      backdropClass: 'mobile-blur-backdrop',
    });

    const portal = new TemplatePortal(this.panelTemplate(), this.viewContainerRef);
    this.overlayRef.attach(portal);
    this.isOpen.set(true);

    this.overlayRef.backdropClick().subscribe(() => this.closeOverlay());
    this.overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') this.closeOverlay();
    });
  }

  private closeOverlay() {
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.isOpen.set(false);
  }

  private resetAndLoad() {
    this.currentPage.set(0);
    this.hasMore.set(true);
    this.loadedUsers.set([]);
    this.loading.set(true);
    this.fetchPage(0);
  }

  private loadNextPage() {
    const nextPage = this.currentPage() + 1;
    this.loadingMore.set(true);
    this.fetchPage(nextPage);
  }

  private fetchPage(page: number) {
    const query = this.searchQuery().trim() || undefined;
    const characterId = this.currentCharacterId();
    if (characterId == null) {
      this.loading.set(false);
      this.loadingMore.set(false);
      return;
    }

    this.locationUsersService
      .getLocationUsers(this.location().id, {
        query,
        filter: this.presenceFilter(),
        page,
        size: PAGE_SIZE,
        characterId,
      })
      .subscribe({
        next: (result) => {
          this.loadedUsers.update((prev) => [
            ...prev,
            ...result.items.map((user) => this.normalizeUser(user)),
          ]);
          this.hasMore.set(result.hasMore);
          this.currentPage.set(page);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.loadingMore.set(false);
        },
      });
  }

  onToggle(trigger: HTMLElement) {
    if (this.isOpen()) {
      this.closeOverlay();
    } else {
      this.openOverlay(trigger);
    }
  }

  onSetPresenceFilter(filter: UserPresenceFilter) {
    if (this.presenceFilter() === filter) return;
    this.presenceFilter.set(filter);
    this.resetAndLoad();
  }

  onPresenceFilterTabChange(value: string): void {
    if (value === 'all' || value === 'online' || value === 'offline') {
      this.onSetPresenceFilter(value);
    }
  }

  onSearchInput(value: string | number) {
    this.searchQuery.set(String(value));

    if (this.searchDebounceTimer) clearTimeout(this.searchDebounceTimer);
    this.searchDebounceTimer = setTimeout(() => this.resetAndLoad(), SEARCH_DEBOUNCE_MS);
  }

  onToggleRoomCollapse(roomId: number) {
    const next = new Set(this.collapsedRooms());
    if (next.has(roomId)) next.delete(roomId);
    else next.add(roomId);
    this.collapsedRooms.set(next);
  }

  // подгрузка следующей страницы при приближении к низу списка
  onListScroll(event: Event) {
    if (this.loadingMore() || !this.hasMore()) return;

    const el = event.target as HTMLElement;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceToBottom < SCROLL_THRESHOLD_PX) {
      this.loadNextPage();
    }
  }

  avatarColor(name: string): string {
    return ACCENT_PALETTE[hashToIndex(name, ACCENT_PALETTE.length)];
  }

  roomColor(roomId: number): string {
    return ACCENT_PALETTE[hashToIndex(String(roomId), ACCENT_PALETTE.length)];
  }

  isRoomCollapsed(roomId: number): boolean {
    return this.collapsedRooms().has(roomId);
  }

  initial(name: string): string {
    return name.charAt(0).toUpperCase();
  }

  formatLastSeen(isoDate: string | null): string {
    return isoDate ? timeAgo(isoDate) : '';
  }

  ngOnDestroy() {
    this.overlayRef?.dispose();
    if (this.searchDebounceTimer) clearTimeout(this.searchDebounceTimer);
  }
}