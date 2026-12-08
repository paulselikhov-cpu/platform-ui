import { computed, inject, runInInjectionContext, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BaseLocationFeature, LocationFeatureContext, LocationFeatureScreen } from '../location-feature.interface';
import { RoomMenuItem } from '../../../shared/menu/context-menu/room-menu-item.interface';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { ChatUserService } from '../../../services/backend-services/http/chat-user.service';
import { MessageService } from '../../../services/message.service';
import { ChatRole, CivicRole } from '../../../models/chatUser/chatUser.interface';
import { EmployeeOfficeView } from './views/employee-office-view/employee-office.view';
import { CityServicesView } from './views/city-services-view/city-services.view';
import { MayorOfficeView } from './views/mayor-office-view/mayor-office.view';
import { MayorEngineView } from './views/mayor-engine-view/mayor-engine.view';

/**
 * Фича системной локации «Мэрия» (code CITY_HALL). Доступ к кабинету
 * сотрудника и панели района определяется гражданской ролью MAYOR.
 */
export class CityHallFeature extends BaseLocationFeature {
  override readonly screens: LocationFeatureScreen[] = [
    {
      id: 'city-services',
      label: 'Услуги мэрии',
      icon: '🏛️',
      component: CityServicesView,
      visible: () => !this.employeeAuthorized(),
    },
    {
      id: 'employee-office',
      label: 'Личный кабинет сотрудника',
      icon: '🪪',
      component: EmployeeOfficeView,
      visible: () => this.employeeAuthorized() && this.isMayor(),
    },
    {
      id: 'district-admin',
      label: 'Управление районом',
      icon: '🏛️',
      component: MayorOfficeView,
      visible: () => this.isMayor(),
    },
    {
      id: 'mayor-engine',
      label: 'Связь с системой',
      icon: '🖥️',
      component: MayorEngineView,
      visible: () => this.isMayor(),
    },
  ];

  private currentUserService!: CurrentChatUserService;
  private chatUserService!: ChatUserService;
  private toast!: MessageService;
  private router!: Router;

  /** Сессия «режим сотрудника мэрии»; действительность роли проверяется отдельно. */
  readonly employeeAuthorized = signal(false);

  readonly isMayor = computed(
    () => this.currentUserService.currentChatUser()?.civicRole === CivicRole.MAYOR,
  );

  readonly isAdmin = computed(
    () => this.currentUserService.currentChatUser()?.role === ChatRole.ADMIN,
  );

  override readonly menuItems: RoomMenuItem[] = [
    {
      id: 'employee-login',
      icon: '🪪',
      label: 'Авторизоваться как сотрудник мэрии',
      confirm: {
        icon: '🪪',
        title: 'Авторизоваться как сотрудник мэрии?',
        message: 'Доступ к кабинету мэрии есть только у мэра района.',
        confirmText: 'Да!',
        cancelText: 'Нет!',
        confirmDanger: false,
      },
      visible: () => this.isMayor() && !this.employeeAuthorized(),
      run: () => this.loginAsEmployee(),
    },
    {
      id: 'employee-logout',
      icon: '🚪',
      label: 'Выйти из профиля сотрудника',
      visible: () => this.employeeAuthorized(),
      run: () => this.logoutEmployee(),
    },
    {
      id: 'admin-appoint-mayor',
      icon: '👑',
      label: 'Админ: назначить меня мэром',
      danger: true,
      confirm: {
        icon: '👑',
        title: 'Назначить себя мэром?',
        message: 'Действие доступно только администраторам платформы.',
        confirmText: 'Да!',
        cancelText: 'Нет!',
        confirmDanger: true,
      },
      visible: () => this.isAdmin() && !this.isMayor(),
      run: () => this.appointSelfAsMayor(),
    },
  ];

  constructor(ctx: LocationFeatureContext) {
    super();
    this.init(ctx);
    runInInjectionContext(ctx.injector, () => {
      this.currentUserService = inject(CurrentChatUserService);
      this.chatUserService = inject(ChatUserService);
      this.toast = inject(MessageService);
      this.router = inject(Router);
    });
  }

  loginAsEmployee(): void {
    if (!this.isMayor()) {
      this.toast.error('Доступ в кабинет мэрии есть только у мэра района');
      return;
    }

    this.employeeAuthorized.set(true);
    this.toast.success('Вы авторизованы как сотрудник мэрии');
    this.router.navigate(['/chat/location', this.ctx.location.code, 'main']);
  }

  logoutEmployee(): void {
    this.employeeAuthorized.set(false);
    this.toast.success('Вы вышли из профиля сотрудника мэрии');
  }

  appointSelfAsMayor(): void {
    const character = this.currentUserService.currentChatUser();
    if (character == null) {
      this.toast.error('Персонаж не найден');
      return;
    }

    this.chatUserService
      .updateCharacterSettings(character.id, { civicRole: CivicRole.MAYOR })
      .subscribe({
        next: () => {
          this.toast.success('Вы назначены мэром района');
          this.currentUserService.refresh();
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Не удалось назначить мэра');
        },
      });
  }
}
