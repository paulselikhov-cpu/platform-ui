import { inject } from '@angular/core';
import { NavItem } from './nav-item.interface';
import { CurrentChatUserService } from '../../services/current-chat-user.service';
import { NotificationUnreadService } from '../../services/notification-unread.service';
import { ChatRole } from '../../models/chatUser/chatUser.interface';

/**
 * Единственный источник пунктов навигации приложения: список, условия
 * видимости, доступность и бейджи. Раскладки (десктопный NavRail, мобильные
 * табы) получают готовые данные и только рисуют их — поэтому пункт,
 * добавленный здесь, появляется везде сразу и не может «потеряться» на одной
 * из платформ.
 *
 * Группы соответствуют экранам мобильной навигации:
 * `locations` (список локаций, создание и поиск), `city` (уведомления,
 * информация о городе), `profile` (настройки приложения и города, работы).
 *
 * Действия фичи локации (меню `⋮`) сюда не входят: их источник — сама фича
 * (`LocationFeature.menuItems`), они привязаны к открытой локации, а не к
 * аккаунту. Поэтому `⋮` всегда означает «действия того, что открыто».
 */
export function buildNavItems(): NavItem[] {
  const currentUser = inject(CurrentChatUserService);
  const unread = inject(NotificationUnreadService);

  /** Настройки города доступны только ADMIN/MODERATOR. */
  const isStaff = (): boolean => {
    const role = currentUser.currentChatUser()?.role;
    return role === ChatRole.ADMIN || role === ChatRole.MODERATOR;
  };

  return [
    // ── Локации ──────────────────────────────────────────────────────────
    {
      id: 'nav.locations.home',
      icon: '🏠',
      label: 'Главная',
      group: 'locations',
      commands: [{ type: 'navigate', commands: ['/chat'] }],
    },
    {
      id: 'nav.locations.create',
      icon: '➕',
      label: 'Создать локацию',
      group: 'locations',
      commands: [{ type: 'navigate', commands: ['/chat/location/create'] }],
    },
    {
      id: 'nav.locations.find',
      icon: '🔍',
      label: 'Найти локацию',
      group: 'locations',
      commands: [{ type: 'navigate', commands: ['/chat/location/find'] }],
    },

    // ── Город ────────────────────────────────────────────────────────────
    {
      id: 'nav.city.notifications',
      icon: '🔔',
      label: 'Уведомления',
      group: 'city',
      commands: [
        { type: 'open-modal', tab: 'notification' },
        { type: 'navigate', commands: ['/chat/city'] },
      ],
      badge: () => unread.count(),
    },
    {
      id: 'nav.city.info',
      icon: 'ℹ️',
      label: 'Информация о городе',
      group: 'city',
      commands: [
        { type: 'open-modal', tab: 'info' },
        { type: 'navigate', commands: ['/chat/city'] },
      ],
    },
    {
      id: 'nav.city.settings',
      icon: '🛠️',
      label: 'Настройки города',
      group: 'profile',
      commands: [{ type: 'navigate', commands: ['/chat/city/info/settings'] }],
      visible: isStaff,
    },

    // ── Персонаж ─────────────────────────────────────────────────────────
    {
      id: 'nav.profile.settings',
      icon: '⚙️',
      label: 'Настройки',
      group: 'profile',
      commands: [
        { type: 'open-modal', tab: 'user-settings' },
        { type: 'navigate', commands: ['/chat/settings'] },
      ],
    },
    {
      id: 'nav.profile.work',
      icon: '🧹',
      label: 'Работать',
      group: 'profile',
      commands: [{ type: 'navigate', commands: ['/chat/work'] }],
    },
  ];
}