import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CityService } from '../../services/backend-services/http/city.service';
import { City } from '../../models/city/city.interface';
import { ChatUserService } from '../../services/backend-services/http/chat-user.service';
import { CurrentChatUserService } from '../../services/current-chat-user.service';
import { AuthService } from '../../services/backend-services/base/auth.service';
import { IChatUser } from '../../models/chatUser/chatUser.interface';
import { DefaultButtonComponent } from '../../shared/default-components/default-button/default-button';
import { ContextMenu } from '../../shared/menu/context-menu/context-menu';
import { RoomMenuItem } from '../../shared/menu/context-menu/room-menu-item.interface';

/**
 * Экран выбора города после регистрации или входа.
 *
 * Логика:
 * 1. Загружает список городов с сервера
 * 2. Проверяет наличие персонажа (ChatUser) в каждом городе
 * 3. Для города с персонажем показывает профиль и кнопку «Войти»
 * 4. Для города без персонажа показывает кнопку «Создать персонажа»
 *
 * «Профиль персонажа» и «город» связаны визуально: профиль встроен в карточку города.
 */
@Component({
  selector: 'app-city-select',
  imports: [DefaultButtonComponent, ContextMenu],
  templateUrl: './city-select.html',
  styleUrl: './city-select.scss'
})
export class CitySelect implements OnInit {
  private router = inject(Router);
  private cityService = inject(CityService);
  private chatUserService = inject(ChatUserService);
  private currentChatUserService = inject(CurrentChatUserService);
  private authService = inject(AuthService);
  readonly menuItems: RoomMenuItem[] = [
    { id: 'logout', icon: '🚪', label: 'Выход', danger: true, run: () => this.logout() },
  ];
  readonly settingsMenuItems: RoomMenuItem[] = [
    { id: 'theme', icon: '🎨', label: 'Оформление', run: () => this.openSettings('theme') },
    { id: 'language', icon: '🌐', label: 'Язык', run: () => this.openSettings('language') },
  ];

  cities = signal<City[]>([]);
  loading = signal(true);

  charactersByCity = signal<Record<number, IChatUser | null>>({});
  checkingCityIds = signal<Set<number>>(new Set());

  ngOnInit() {
    this.cityService.getAllCities().subscribe({
      next: (cities) => {
        this.cities.set(cities);
        this.loading.set(false);

        const userId = this.authService.currentUser()?.userId;
        if (!userId) {
          return;
        }

        this.checkingCityIds.set(new Set(cities.map(city => city.id)));
        cities.forEach(city => this.loadCharacterForCity(userId, city));
      },
      error: () => this.loading.set(false)
    });
  }

  /**
   * Загружает персонажа конкретного пользователя для указанного города.
   */
  private loadCharacterForCity(userId: number, city: City) {
    this.chatUserService.getChatUserByUserIdAndCity(userId, city.id).subscribe({
      next: (chatUser) => {
        this.charactersByCity.update(characters => ({ ...characters, [city.id]: chatUser }));
        this.checkingCityIds.update(ids => {
          const next = new Set(ids);
          next.delete(city.id);
          return next;
        });
      },
      error: () => {
        this.charactersByCity.update(characters => ({ ...characters, [city.id]: null }));
        this.checkingCityIds.update(ids => {
          const next = new Set(ids);
          next.delete(city.id);
          return next;
        });
      }
    });
  }

  /** Вход в игру с существующим персонажем */
  enterCity(city: City) {
    this.currentChatUserService.setCityId(city.id);
    this.router.navigate(['/chat']);
  }

  /** Создать персонажа в выбранном городе */
  createCharacter(city: City) {
    this.currentChatUserService.setCityId(city.id);
    this.router.navigate(['/character-create']);
  }

  private openSettings(page: 'theme' | 'language'): void {
    void this.router.navigate(['/settings', page], { state: { returnUrl: this.router.url } });
  }

  logout() {
    this.authService.logout();
  }
}