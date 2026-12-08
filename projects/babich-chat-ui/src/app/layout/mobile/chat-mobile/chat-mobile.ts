import { Component, computed, effect, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, EMPTY } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { IosSafariViewportDirective } from '../directives/ios-safari-viewport.directive';

import { ChatShellState } from '../../chat-shell/chat-shell-state';
import { ChatTabRouteStore } from '../../../shared/nav/chat-tab-route.store';
import { resolveLocationIcon } from '../../../features/location/location-icons';
import { resolveRoomActions } from '../../../features/location/room-view/room-actions.factory';
import { ContextMenu } from '../../../shared/menu/context-menu/context-menu';
import { RoomMenuItem } from '../../../shared/menu/context-menu/room-menu-item.interface';
import { MobileTabBar, type MobileTab } from '../../../shared/components/mobile/mobile-tab-bar/mobile-tab-bar';
import { MobileTabBarActionService } from '../../../shared/components/mobile/mobile-tab-bar/mobile-tab-bar-action.service';
import { SwipeBackDirective } from '../directives/swipe-back.directive';
import { PullToRefresh } from '../../../shared/components/pull-to-refresh/pull-to-refresh';
import { Sidebar } from '../../../features/sidebar/sidebar';
import { RoomList } from '../../../features/location/room-list/room-list';
import { LocationEmpty } from '../../../features/location/location-empty/location-empty';
import { RoomView } from '../../../features/location/room-view/room-view';
import { LocationMain } from '../../../features/location/location-main/location-main';
import { LocationUsersMenu } from '../../../features/location/location-users-menu/location-users-menu';
import { LocationFeatureView } from '../../../features/location/location-feature-view/location-feature-view';
import { CreateLocation } from '../../../features/location/create-location/create-location';
import { FindLocation } from '../../../features/location/find-location/find-location';
import { WorkPage } from '../../../features/economy/work-page/work-page';
import { CharacterPanel } from '../../../shared/components/character-panel/character-panel';
import { LocationInfoPanel } from '../../../shared/components/location-info-panel/location-info-panel';
import { getInventoryTypeLabel, InventoryPage } from '../../../features/inventory/inventory-page';
import { DistrictTabView } from '../views/district-tab-view/district-tab-view';
import { SettingsScreen } from '../views/settings-screen/settings-screen';
import { DistrictSettingsMenu } from '../../../shared/menu/district-settings-menu/district-settings-menu';
import { MessageService } from '../../../services/message.service';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../shared/default-components/default-list/default-list';
import { DefaultGhostButton } from '../../../shared/default-components/default-ghost-button/default-ghost-button';
import { DefaultSteps } from '../../../shared/default-components/default-steps/default-steps';
import { DefaultGhostInput } from '../../../shared/default-components/default-ghost-input/default-ghost-input';
import { DistrictSettingsButton } from '../../../shared/components/buttons/district-settings-button/district-settings-button';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { MessageSelectionService } from '../../../features/chat/chat-area/services/message-selection.service';
import { MessageSelectionActions } from '../../../shared/components/message-selection-actions/message-selection-actions';
import { LocationType } from '../../../models/location/location-type.enum';
import { ChatRole } from '../../../models/chatUser/chatUser.interface';
import { DistrictService } from '../../../services/backend-services/http/district.service';
import { OnlineTrackingService } from '../../../features/location/room-view/services/online-tracking.service';
import { SETTINGS_PAGE_TITLES } from '../../../shared/menu/settings-menu/settings-menu';
import type { DefaultSize } from '../../../shared/default-components/default-base';

/**
 * Мобильная раскладка чата (окно ≤ 900px): полноэкранные экраны, верхняя
 * шапка и нижний таб-бар «Локации / Район / Персонаж».
 *
 * Навигация полностью построена на маршрутах: активная вкладка берётся из
 * данных маршрута, поэтому любой экран открывается прямой ссылкой и переживает F5.
 *
 * Таб-бар скрыт в комнате: там занимает место шапка с кнопкой «назад» —
 * полноэкранный чат должен выглядеть как мессенджер, а не как экран внутри
 * приложения.
 */
@Component({
  selector: 'app-chat-mobile',
  imports: [
    MobileTabBar, SwipeBackDirective, PullToRefresh, IosSafariViewportDirective, Sidebar, RoomList, LocationEmpty, RoomView,
    LocationMain, LocationUsersMenu, LocationFeatureView, CreateLocation, FindLocation, WorkPage,
    CharacterPanel, LocationInfoPanel, InventoryPage, DistrictTabView, SettingsScreen, ContextMenu,
    DefaultButtonComponent, DefaultList, DefaultGhostButton,
    MessageSelectionActions, DistrictSettingsButton, DistrictSettingsMenu,
    DefaultSteps, DefaultGhostInput,
  ],
  templateUrl: './chat-mobile.html',
  styleUrl: './chat-mobile.scss',
})
export class ChatMobile {
  readonly state = inject(ChatShellState);
  readonly headerSize = input<DefaultSize>('l');
  readonly headerControlSize = input<DefaultSize>('s');
  readonly sidebarSize = input<DefaultSize>('l');
  readonly locationSize = input<DefaultSize>('l');

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly tabRouteStore = inject(ChatTabRouteStore);
  private readonly messageService = inject(MessageService);
  readonly mobileTabBarAction = inject(MobileTabBarActionService);
  private readonly currentChatUserService = inject(CurrentChatUserService);
  private readonly districtService = inject(DistrictService);
  private readonly onlineTrackingService = inject(OnlineTrackingService);
  readonly roomView = viewChild(RoomView);
  readonly messageSelection = inject(MessageSelectionService);
  readonly districtSettingsMenu = viewChild(DistrictSettingsMenu);
  readonly showDistrictSettingsButton = computed(() => {
    const role = this.currentChatUserService.currentChatUser()?.role;
    return role === ChatRole.ADMIN || role === ChatRole.MODERATOR;
  });
  readonly showUsersPanelButton = computed(() => {
    const location = this.state.selectedLocation();
    return !this.state.inventoryOpen() &&
      location != null &&
      location.type !== LocationType.SYSTEM &&
      location.memberRole !== 'SYSTEM' &&
      this.state.panel() === 'location' &&
      !this.state.locationLoading() &&
      this.state.selectedRoom() === null &&
      this.state.selectedFeatureId() === null;
  });
  readonly characterId = computed(
    () => this.currentChatUserService.currentChatUser()?.id ?? 0,
  );
  readonly onlineState = toSignal(
    combineLatest([
      toObservable(this.state.selectedLocation),
      toObservable(this.showUsersPanelButton),
      toObservable(this.characterId),
    ]).pipe(
      switchMap(([location, showUsersPanelButton, characterId]) =>
        location && showUsersPanelButton && characterId > 0
          ? this.onlineTrackingService.getPresence$(location.id, characterId)
          : EMPTY,
      ),
    ),
    { initialValue: null },
  );
  private readonly routeData = toSignal(this.route.data, {
    initialValue: this.route.snapshot.data,
  });

  readonly districtName = signal<string | null>(
    this.districtService.getCachedDistrictName(this.currentChatUserService.selectedDistrictId()),
  );
  readonly settingsHeaderTitle = computed(() => {
    const page = this.state.settingsPage();
    return page === 'menu' ? null : SETTINGS_PAGE_TITLES[page];
  });
  readonly sidebarLocationTab = signal<'mine' | 'system'>(
    this.tabRouteStore.rememberedLocationListTab,
  );
  readonly locationSearchFocused = signal(false);
  readonly contentFormControlFocused = signal(false);
  readonly showMobileTabBar = computed(() =>
    !this.isChatScreen() &&
    !(this.state.panel() === 'empty' && this.locationSearchFocused()) &&
    (!this.contentFormControlFocused() || this.mobileTabBarAction.action() !== null),
  );
  readonly sidebarMyLocationsSearch = signal('');
  readonly sidebarSystemLocationsSearch = signal('');
  readonly profilePullDistance = signal(0);
  readonly profilePulling = signal(false);
  readonly locationInfoOpen = signal(false);
  readonly showLocationInfoTrigger = computed(() =>
    !this.state.inventoryOpen() &&
    this.state.panel() === 'location' &&
    !this.state.locationLoading() &&
    this.state.selectedLocation() != null &&
    this.state.selectedRoom() === null &&
    this.state.selectedFeatureId() === null,
  );
  readonly profilePullTransform = computed(() => {
    const distance = this.profilePullDistance();
    return distance > 0 ? `translateY(${distance * 0.5}px)` : 'none';
  });
  readonly profileAvatarScale = computed(() =>
    String(1 + this.profilePullDistance() / 400),
  );
  readonly createLocationPage = viewChild(CreateLocation);
  readonly createLocationStep = computed(() => this.createLocationPage()?.step() ?? 1);
  readonly sidebarSearchValue = computed(() =>
    this.sidebarLocationTab() === 'mine'
      ? this.sidebarMyLocationsSearch()
      : this.sidebarSystemLocationsSearch(),
  );

  constructor() {
    effect(() => {
      if (!this.showLocationInfoTrigger()) this.closeLocationInfo();
    });

    effect(() => {
      if (this.state.panel() !== 'empty') this.locationSearchFocused.set(false);
    });

    effect((onCleanup) => {
      const districtId = this.currentChatUserService.selectedDistrictId();
      this.districtName.set(this.districtService.getCachedDistrictName(districtId));
      if (districtId == null) return;

      const subscription = this.districtService.getDistrictById(districtId).subscribe({
        next: (district) => this.districtName.set(district.name),
        error: () => {
          if (this.districtService.getCachedDistrictName(districtId) == null) {
            this.districtName.set(null);
          }
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  /** Пункты «⋮» на вкладке «Локации»: действия со списком локаций. */
  private readonly locationListItems: RoomMenuItem[] = [
    { id: 'create-location', icon: '➕',  label: 'Создать локацию', run: () => this.state.onCreateLocation() },
    { id: 'find-location', icon: '🔍', label: 'Найти локацию', run: () => this.state.onFindLocation() },
  ];

  private readonly profileItems: RoomMenuItem[] = [
    { id: 'change-district', icon: '🗺️', label: 'Сменить район', run: () => this.onChangeDistrict() },
  ];

  /**
   * Иконка шапки: внутри локации — иконка самой локации (мэрия, банк и т.п.),
   * на списке локаций и вкладках — иконка вкладки. Так переход внутрь локации
   * читается как смена контекста, а не как переключение раздела.
   */
  readonly headerIcon = computed<string>(() =>
    this.state.inventoryOpen()
      ? '🎒'
      : this.state.panel() === 'location'
      ? resolveLocationIcon(this.state.selectedLocation())
      : '🏠',
  );

  /** Активная вкладка таб-бара; экраны локации относятся к вкладке «Локации». */
  readonly activeTab = computed<MobileTab | null>(() => {
    if (this.state.panel() === 'settings') return null;
    const tab = this.routeData()['tab'];
    return tab === 'locations' || tab === 'district' || tab === 'profile'
      ? tab
      : 'locations';
  });

  /**
   * Заголовок шапки. Шапки отдельных экранов (LocationHeader) на мобиле
   * скрыты, поэтому название комнаты, локации и раздела берётся здесь.
   */
  readonly headerTitle = computed<string>(() => {
    if (this.state.inventoryOpen()) {
      const selectedType = this.state.inventoryType();
      return selectedType ? getInventoryTypeLabel(selectedType) : 'Инвентарь';
    }
    switch (this.state.panel()) {
      case 'empty': return 'Локации';
      case 'district': return 'Район';
      case 'district-settings': return 'Настройки района';
      case 'profile': return 'Персонаж';
      case 'settings': return 'Аккаунт';
      case 'create': return this.createLocationStep() === 1 ? 'Выберите шаблон' : 'Настройте локацию';
      case 'find': return 'Найти локацию';
      case 'work': return 'Работа';
      default: {
        const room = this.state.selectedRoom();
        if (room) return room.name;
        const location = this.state.selectedLocation()?.name;
        if (this.state.locationLoading()) return location ?? '';
        return location ?? 'Локации';
      }
    }
  });

  /**
   * Пункты «⋮» — действия того, что открыто. На списке локаций — создать/найти
   * локацию; на вкладке персонажа — смена района; в комнате — действия комнаты;
   * в локации — действия фичи.
   */
  readonly overflowItems = computed<RoomMenuItem[]>(() => {
    if (this.state.inventoryOpen()) return [];
    const panel = this.state.panel();
    if (panel === 'empty') return this.locationListItems;
    if (panel === 'profile') return this.profileItems;
    if (panel !== 'location') return [];

    const location = this.state.selectedLocation();
    const room = this.state.selectedRoom();
    if (room && location) return resolveRoomActions(location, room);
    return this.state.featureMenuItems();
  });

  /** Полноэкранный чат: таб-бар скрыт, шапка с «назад». */
  isChatScreen(): boolean {
    return !this.state.inventoryOpen() &&
      this.state.panel() === 'location' &&
      this.state.selectedRoom() != null;
  }

  isRoomListScreen(): boolean {
    return !this.state.inventoryOpen() &&
      this.state.panel() === 'location' &&
      this.state.selectedLocation() != null &&
      this.state.selectedRoom() === null &&
      this.state.selectedFeatureId() === null;
  }

  cancelMessageSelection(): void {
    this.roomView()?.cancelMessageSelection();
  }

  copySelectedMessages(): void {
    this.roomView()?.copySelectedMessages(false);
  }

  deleteSelectedMessages(): void {
    this.roomView()?.deleteSelectedMessages();
  }

  replyToSelectedMessage(): void {
    this.roomView()?.replyToSelectedMessage();
  }

  /** Показывать кнопку «назад»: вне корневого экрана вкладки она нужна. */
  showBack(): boolean {
    if (this.state.inventoryOpen()) return true;
    const panel = this.state.panel();
    return panel !== 'empty' && panel !== 'district' && panel !== 'profile';
  }

  get isDistrictInfoSubpage(): boolean {
    return this.state.panel() === 'district' &&
      this.router.url.startsWith('/chat/district/info/');
  }

  get districtHeaderTitle(): string | null {
    const path = this.router.url.split(/[?#]/, 1)[0];
    if (
      path === '/chat/district' ||
      path === '/chat/district/notifications' ||
      path === '/chat/district/info'
    ) {
      return this.districtName() ?? 'Район';
    }
    return null;
  }

  onSidebarSearchChange(value: string | number): void {
    const query = String(value);
    if (this.sidebarLocationTab() === 'mine') {
      this.sidebarMyLocationsSearch.set(query);
    } else {
      this.sidebarSystemLocationsSearch.set(query);
    }
  }

  onContentFocusIn(event: FocusEvent): void {
    if (this.isFormControl(event.target)) {
      this.contentFormControlFocused.set(true);
    }
  }

  onContentFocusOut(event: FocusEvent): void {
    this.contentFormControlFocused.set(this.isFormControl(event.relatedTarget));
  }

  private isFormControl(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    );
  }

  onSidebarLocationTabChange(tab: 'mine' | 'system'): void {
    this.sidebarLocationTab.set(tab);
    this.tabRouteStore.rememberLocationListTab(tab);
  }

  onProfilePullDistanceChange(distance: number): void {
    this.profilePullDistance.set(distance);
  }

  onProfilePullingChange(pulling: boolean): void {
    this.profilePulling.set(pulling);
  }

  onSettingsBack(): void {
    if (this.state.settingsPage() !== 'menu') {
      this.state.onSettingsPageSelected('menu');
      return;
    }
    this.state.onSettingsBack();
  }

  onDistrictBack(): void {
    this.router.navigateByUrl('/chat/district/info');
  }

  onOpenDistrictSettings(): void {
    this.tabRouteStore.rememberDistrictSettingsReturnRoute('/chat/me');
    void this.router.navigateByUrl('/chat/district/info/settings');
  }

  onTabSelected(tab: MobileTab): void {
    this.tabRouteStore.clearDistrictSettingsReturnRoute();
    const target = tab === 'locations'
      ? '/chat'
      : tab === 'district'
        ? '/chat/district'
        : '/chat/me';

    this.router.navigateByUrl(target);
  }

  onLocationFlowBack(): void {
    if (this.state.panel() === 'create' && this.createLocationPage()?.step() === 2) {
      this.createLocationPage()?.goBack();
      return;
    }
    this.state.onCancelled();
  }

  /**
   * Кнопка «назад» и свайп от левого края. Из комнаты или раздела возвращаемся
   * на экран локации (главное меню и список комнат нарисованы на одном экране).
   */
  onBack(): void {
    if (this.state.inventoryOpen()) {
      this.state.onInventoryBack();
      return;
    }
    if (this.state.panel() === 'settings') {
      this.onSettingsBack();
      return;
    }
    if (this.state.panel() === 'district-settings') {
      this.districtSettingsMenu()?.backToMenu();
      return;
    }
    if (this.state.panel() === 'create' || this.state.panel() === 'find') {
      this.onLocationFlowBack();
      return;
    }
    if (this.state.panel() === 'work') {
      this.state.onWorkBack();
      return;
    }

    const location = this.state.selectedLocation();
    if (
      (this.isChatScreen() || this.state.selectedFeatureId() != null) &&
      location != null
    ) {
      this.router.navigate(['/chat/location', location.code, 'main']);
      return;
    }
    if (this.state.panel() === 'location') {
      this.router.navigateByUrl('/chat');
      return;
    }
    this.state.onCancelled();
  }

  onLocationSelected(location: Parameters<ChatShellState['onLocationSelected']>[0]): void {
    this.state.onLocationSelected(location);
  }

  toggleLocationInfo(): void {
    this.locationInfoOpen.update((open) => !open);
  }

  closeLocationInfo(): void {
    this.locationInfoOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeLocationInfo(): void {
    if (this.locationInfoOpen()) this.closeLocationInfo();
  }

  onRoomSelected(room: Parameters<ChatShellState['onRoomSelected']>[0]): void {
    this.state.onRoomSelected(room);
  }

  /**
   * Пункт «Работать» доступен всегда: без лицензии показываем, чего не
   * хватает, и уводим на экран работ — серая кнопка ничего не сообщает.
   */
  onWorkClicked(hasLicence: boolean): void {
    if (!hasLicence) {
      this.messageService.warning(
        'Чтобы работать, нужны паспорт и лицензия на работу. Подайте заявку в разделе «Работы».',
      );
    }
    this.state.onWork();
  }

  onOpenSettings(): void {
    this.tabRouteStore.rememberSettingsReturnRoute(
      this.router.url.split(/[?#]/, 1)[0],
    );
    this.router.navigate(['/chat/settings']);
  }

  private onChangeDistrict(): void {
    this.router.navigate(['/district-select'], { queryParams: { changeDistrict: true } });
  }
}