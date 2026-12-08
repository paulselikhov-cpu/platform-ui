import { booleanAttribute, Component, inject, input, model, output, signal, computed, effect } from '@angular/core';
import { LocationItem } from './location-item/location-item';
import { AuthService } from '../../services/backend-services/base/auth.service';
import { ILocation } from '../../models/location/location.interface';
import { ConfirmModal, ConfirmModalConfig } from '../../shared/components/modals/confirm-modal/confirm-modal';
import { OnlineTrackingSidebarService } from './service/online-tracking-sidebar.service';
import { UnreadTrackingSidebarService } from './service/unread-tracking-sidebar.service';
import { LocationService } from '../../services/backend-services/http/location.service';
import { DistrictService } from '../../services/backend-services/http/district.service';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { combineLatest, of, switchMap } from 'rxjs';
import { ChatUserService } from '../../services/backend-services/http/chat-user.service';
import { IChatUser } from '../../models/chatUser/chatUser.interface';
import { District } from '../../models/district/district.interface';
import { LOCATION_TYPE_LABELS, LocationType, SystemLocationCode } from '../../models/location/location-type.enum';
import { CurrentChatUserService } from '../../services/current-chat-user.service';
import { DefaultInput } from '../../shared/default-components/default-input/default-input.component';
import { DefaultTabsSet, DefaultTabOption } from '../../shared/default-components/default-tabs-set/default-tabs-set';
import type { DefaultSize } from '../../shared/default-components/default-base';
import { SwipeTabsDirective } from '../../shared/directives/swipe-tabs.directive';
import { PullToRefresh } from '../../shared/components/pull-to-refresh/pull-to-refresh';
import { MessageService } from '../../services/message.service';

@Component({
  selector: 'app-sidebar',
  imports: [
    LocationItem, ConfirmModal, DefaultInput, DefaultTabsSet,
    PullToRefresh, SwipeTabsDirective,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class Sidebar {
  private readonly locationService = inject(LocationService);
  private readonly districtService = inject(DistrictService);
  private readonly authService = inject(AuthService);
  private readonly chatUserService = inject(ChatUserService);
  private readonly onlineTrackingSidebarService = inject(OnlineTrackingSidebarService);
  private readonly unreadTrackingSidebarService = inject(UnreadTrackingSidebarService);
  private readonly currentChatUserService = inject(CurrentChatUserService);
  private readonly messageService = inject(MessageService);

  locationSelected = output<ILocation>();
  systemLocationSelected = output<ILocation>();
  createLocation = output<void>();
  findLocation = output<void>(); // output для кнопки поиска

  locations = signal<ILocation[]>([]);
  districts = signal<District[]>([]);
  loading = signal(true);
  showLoading = signal(false);
  refreshing = signal(false);
  districtsLoading = signal(true);
  selectedLocationTab = model<'mine' | 'system'>('mine');
  readonly mobileCategory = signal<'mine' | 'system' | 'business' | 'private' | 'public'>('mine');
  readonly locationTabs: DefaultTabOption[] = [
    { id: 'mine', label: 'Мои' },
    { id: 'system', label: 'Системные' },
  ];
  readonly mobileLocationTabs: Array<{
    id: 'mine' | 'system' | 'business' | 'private' | 'public';
    label: string;
    icon: string;
  }> = [
    { id: 'mine', label: 'Мои', icon: '👤' },
    { id: 'system', label: 'Системные', icon: '🏛️' },
    { id: 'business', label: 'Бизнес', icon: '💼' },
    { id: 'private', label: 'Приватные', icon: '🔒' },
    { id: 'public', label: 'Публичные', icon: '🌐' },
  ];
  readonly size = input<DefaultSize>('l');
  myLocationsSearch = model('');
  systemLocationsSearch = model('');
  readonly searchInHeader = input(false, { transform: booleanAttribute });

  /** id активной локации из URL — источник подсветки (роутинг, а не localStorage). */
  activeLocationId = input<number | null>(null);

  // Только пользовательские локации (системные исключены).
  // Отличие определяется type = SYSTEM (флага is_system больше нет).
  readonly userLocations = computed(() => {
    return this.locations().filter(l => l.type !== LocationType.SYSTEM);
  });
  readonly filteredUserLocations = computed(() =>
    this.filterLocations(this.userLocations(), this.myLocationsSearch()),
  );
  readonly businessLocations = computed(() =>
    this.userLocations().filter(location => location.type === LocationType.BUSINESS),
  );
  readonly filteredBusinessLocations = computed(() =>
    this.filterLocations(this.businessLocations(), this.myLocationsSearch()),
  );
  readonly privateLocations = computed(() =>
    this.userLocations().filter(location => !location.isPublic),
  );
  readonly filteredPrivateLocations = computed(() =>
    this.filterLocations(this.privateLocations(), this.myLocationsSearch()),
  );

  // Только системные локации — источник: районы из /api/districts (не зависят от членства).
  // Фильтруем по району персонажа, чтобы не показывать системки чужих районов.
  readonly systemLocations = computed(() => {
    const districtId = this.chatUser()?.districtId;

    if (districtId == null) {
      return [];
    }

    const district = this.districts().find(
      district => district.id === districtId,
    );

    //TODO Временный фильтр
    const locations = (district?.systemLocations ?? []).map(location => ({
      ...location,
      disabled:
      location.code !== SystemLocationCode.GENERAL_MARKET
      && location.code !== SystemLocationCode.LENIN_SQUARE
      && location.code !== SystemLocationCode.CITY_HALL
      && location.code !== SystemLocationCode.WAREHOUSE,
    }));

    return locations;
  });
  readonly filteredSystemLocations = computed(() =>
    this.filterLocations(
      this.systemLocations().filter(location => !location.disabled),
      this.systemLocationsSearch(),
    ),
  );
  readonly systemLocationCount = computed(() =>
    this.systemLocations().filter(location => !location.disabled).length,
  );
  readonly publicLocations = computed(() => {
    const ids = new Set<number>();
    return [
      ...this.systemLocations().filter(location => !location.disabled),
      ...this.userLocations().filter(location => location.isPublic),
    ].filter(location => {
      if (ids.has(location.id)) return false;
      ids.add(location.id);
      return true;
    });
  });
  readonly filteredPublicLocations = computed(() =>
    this.filterLocations(
      this.publicLocations(),
      this.myLocationsSearch().trim() || this.systemLocationsSearch(),
    ),
  );
  readonly user = this.authService.currentUser;
  readonly locationTypeLabels = LOCATION_TYPE_LABELS;
  readonly systemLocationIcons: Record<string, string> = {
    [SystemLocationCode.CITY_HALL]: '🏛️',
    [SystemLocationCode.LENIN_SQUARE]: '📢',
    [SystemLocationCode.POLICE_STATION]: '👮',
    [SystemLocationCode.PRISON]: '🔒',
    [SystemLocationCode.BANK]: '🏦',
    [SystemLocationCode.WAREHOUSE]: '📦',
    [SystemLocationCode.GENERAL_MARKET]: '🛒',
    [SystemLocationCode.REAL_ESTATE_MARKET]: '🏘️',
  };

  showModal = signal(false);
  modalLocation = signal<ILocation | null>(null);
  modalAction = signal<'leave' | 'delete'>('leave');
  actionLoading = signal(false);

  /* TODO понять, нужна ли нам автоматическая отмена -  toObservable/rxjs тут используются не ради усложнения, а ради автоматической отмены устаревших запросов при switchMap.*/
  readonly chatUser = toSignal<IChatUser | null>(
    combineLatest([
      toObservable(this.user),
      toObservable(this.currentChatUserService.selectedDistrictId),
    ]).pipe(
      switchMap(([user, districtId]) => {
        if (user?.userId && districtId) {
          return this.chatUserService.getChatUserByUserIdAndDistrict(user.userId, districtId);
        }
        return of(null);
      }),
    ),
    { initialValue: null }
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.loading()) {
        this.showLoading.set(false);
        return;
      }

      const timeoutId = setTimeout(() => this.showLoading.set(true), 200);
      onCleanup(() => clearTimeout(timeoutId));
    });

    effect((onCleanup) => {
      const character = this.chatUser();
      if (!character) {
        this.districtsLoading.set(false);
        return;
      }

      const subscription = this.districtService.getAllDistricts(character.id).subscribe({
        next: districts => {
          this.districts.set(districts);
          this.districtsLoading.set(false);
        },
        error: () => {
          this.districtsLoading.set(false);
          this.messageService.error('Не удалось загрузить системные локации');
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });

    effect(() => {
      const character = this.chatUser();
      if (!character) {
        this.onlineTrackingSidebarService.track([], null).subscribe();
        this.unreadTrackingSidebarService.track([], null).subscribe();
        return;
      }

      // отслеживаем как приватные (членство), так и системные локации (публичные)
      const ids = [...this.userLocations(), ...this.systemLocations()].map(l => l.id);
      this.onlineTrackingSidebarService.track(ids, character.id).subscribe();
      this.unreadTrackingSidebarService.track(ids, character.id).subscribe();
    });

    effect((onCleanup) => {
      const chatUser = this.chatUser();
      if (!chatUser) {
        this.locations.set([]);
        this.loading.set(false);
        return;
      }

      this.loading.set(true);
      const subscription = this.locationService.getMyLocations(chatUser.id).subscribe({
        next: (locations) => {
          if (this.chatUser()?.id !== chatUser.id) return;
          this.locations.set(locations);
          this.loading.set(false);
        },
        error: () => {
          if (this.chatUser()?.id === chatUser.id) this.loading.set(false);
        }
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  onLocationTabChange(tab: string): void {
    if (tab === 'mine' || tab === 'system') {
      this.selectedLocationTab.set(tab);
      this.mobileCategory.set(tab);
    }
  }

  onMobileCategoryChange(category: 'mine' | 'system' | 'business' | 'private' | 'public'): void {
    this.mobileCategory.set(category);
    if (category === 'system') {
      this.selectedLocationTab.set('system');
    } else {
      this.selectedLocationTab.set('mine');
    }
  }

  onTabsSwipe(direction: 'left' | 'right'): void {
    const tabs = ['mine', 'system'] as const;
    const currentIndex = tabs.indexOf(this.selectedLocationTab());
    const nextTab = tabs[currentIndex + (direction === 'left' ? 1 : -1)];
    if (nextTab) this.selectedLocationTab.set(nextTab);
  }

  private filterLocations(locations: ILocation[], query: string): ILocation[] {
    const normalizedQuery = query.toLowerCase().trim();
    if (!normalizedQuery) return locations;

    return locations.filter(location =>
      location.name.toLowerCase().includes(normalizedQuery) ||
      (location.description?.toLowerCase().includes(normalizedQuery) ?? false),
    );
  }

  selectLocation(location: ILocation) {
    this.locationSelected.emit(location);
  }

  selectSystemLocation(location: ILocation) {
    this.systemLocationSelected.emit(location);
  }

  getSystemLocationIcon(code?: string): string {
    return code && this.systemLocationIcons[code] ? this.systemLocationIcons[code] : '🏛️';
  }

  // обновить список после вступления в новую локацию
  refresh(callback?: () => void) {
    if (this.refreshing()) return;

    const chatUser = this.chatUser();
    if (!chatUser) return;

    const startedAt = Date.now();
    this.refreshing.set(true);
    this.locationService.getMyLocations(chatUser.id).subscribe({
      next: (locations) => {
        if (this.chatUser()?.id !== chatUser.id) {
          this.finishRefresh(startedAt);
          return;
        }
        this.locations.set(locations);
        this.finishRefresh(startedAt);
        callback?.();
      },
      error: () => {
        this.finishRefresh(startedAt);
        this.messageService.error('Не удалось обновить список локаций');
      },
    });
  }

  onRefreshRequested(): void {
    if (this.selectedLocationTab() === 'mine') {
      if (this.loading()) return;
      this.refresh();
      return;
    }

    if (this.refreshing() || this.districtsLoading()) return;
    const characterId = this.chatUser()?.id;
    if (!characterId) return;
    const startedAt = Date.now();
    this.refreshing.set(true);
    this.districtService.getAllDistricts(characterId).subscribe({
      next: (districts) => {
        if (this.chatUser()?.id !== characterId) {
          this.finishRefresh(startedAt);
          return;
        }
        this.districts.set(districts);
        this.finishRefresh(startedAt);
      },
      error: () => {
        this.finishRefresh(startedAt);
        this.messageService.error('Не удалось обновить системные локации');
      },
    });
  }

  private finishRefresh(startedAt: number): void {
    const remaining = Math.max(0, 700 - (Date.now() - startedAt));
    setTimeout(() => this.refreshing.set(false), remaining);
  }

  onContextAction(event: { action: 'leave' | 'delete', location: ILocation }) {
    this.modalLocation.set(event.location);
    this.modalAction.set(event.action);
    this.showModal.set(true);
  }

  confirmAction() {
    const chatUser = this.chatUser();
    const location = this.modalLocation();
    if (!chatUser || !location) return;

    this.actionLoading.set(true);

    const action$ = this.modalAction() === 'delete'
      ? this.locationService.deleteLocation(location.id, chatUser.id)
      : this.locationService.leaveLocation(location.id, chatUser.id);

    action$.subscribe({
      next: () => {
        this.showModal.set(false);
        this.actionLoading.set(false);
        this.refresh();
      },
      error: () => this.actionLoading.set(false)
    });
  }

  cancelAction() {
    this.showModal.set(false);
    this.modalLocation.set(null);
  }

  // добавь геттер для конфига
  get modalConfig(): ConfirmModalConfig {
    const loc = this.modalLocation();
    return this.modalAction() === 'delete'
      ? {
          icon: '🗑',
          title: 'Удалить локацию?',
          message: `Вы собираетесь удалить локацию <strong>${loc?.name}</strong>. Все комнаты и история сообщений будут удалены безвозвратно!`,
          confirmText: 'Удалить',
          cancelText: 'Отмена',
        }
      : {
          icon: '🚪',
          title: 'Покинуть локацию?',
          message: `Вы точно хотите покинуть локацию <strong>${loc?.name}</strong>?`,
          confirmText: 'Покинуть',
          cancelText: 'Отмена',
        };
  }
}