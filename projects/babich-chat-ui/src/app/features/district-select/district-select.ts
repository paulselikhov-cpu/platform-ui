import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DistrictService } from '../../services/backend-services/http/district.service';
import { District } from '../../models/district/district.interface';
import { ChatUserService } from '../../services/backend-services/http/chat-user.service';
import { CurrentChatUserService } from '../../services/current-chat-user.service';
import { AuthService } from '../../services/backend-services/base/auth.service';
import { IChatUser } from '../../models/chatUser/chatUser.interface';
import { DefaultButtonComponent } from '../../shared/default-components/default-button/default-button';
import { ContextMenu } from '../../shared/menu/context-menu/context-menu';
import { RoomMenuItem } from '../../shared/menu/context-menu/room-menu-item.interface';

/**
 * Экран выбора района после регистрации или входа.
 *
 * Логика:
 * 1. Загружает список районов с сервера
 * 2. Проверяет наличие персонажа (ChatUser) в каждом районе
 * 3. Для района с персонажем показывает профиль и кнопку «Войти»
 * 4. Для района без персонажа показывает кнопку «Создать персонажа»
 *
 * «Профиль персонажа» и «район» связаны визуально: профиль встроен в карточку района.
 */
@Component({
  selector: 'app-district-select',
  imports: [DefaultButtonComponent, ContextMenu],
  templateUrl: './district-select.html',
  styleUrl: './district-select.scss'
})
export class DistrictSelect implements OnInit {
  private router = inject(Router);
  private districtService = inject(DistrictService);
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

  districts = signal<District[]>([]);
  loading = signal(true);

  charactersByDistrict = signal<Record<number, IChatUser | null>>({});
  checkingDistrictIds = signal<Set<number>>(new Set());

  ngOnInit() {
    this.districtService.getAllDistricts().subscribe({
      next: (districts) => {
        this.districts.set(districts);
        this.loading.set(false);

        const userId = this.authService.currentUser()?.userId;
        if (!userId) {
          return;
        }

        this.checkingDistrictIds.set(new Set(districts.map(district => district.id)));
        districts.forEach(district => this.loadCharacterForDistrict(userId, district));
      },
      error: () => this.loading.set(false)
    });
  }

  /**
   * Загружает персонажа конкретного пользователя для указанного района.
   */
  private loadCharacterForDistrict(userId: number, district: District) {
    this.chatUserService.getChatUserByUserIdAndDistrict(userId, district.id).subscribe({
      next: (chatUser) => {
        this.charactersByDistrict.update(characters => ({ ...characters, [district.id]: chatUser }));
        this.checkingDistrictIds.update(ids => {
          const next = new Set(ids);
          next.delete(district.id);
          return next;
        });
      },
      error: () => {
        this.charactersByDistrict.update(characters => ({ ...characters, [district.id]: null }));
        this.checkingDistrictIds.update(ids => {
          const next = new Set(ids);
          next.delete(district.id);
          return next;
        });
      }
    });
  }

  /** Вход в игру с существующим персонажем */
  enterDistrict(district: District) {
    this.currentChatUserService.setDistrictId(district.id);
    this.router.navigate(['/chat']);
  }

  /** Создать персонажа в выбранном районе */
  createCharacter(district: District) {
    this.currentChatUserService.setDistrictId(district.id);
    this.router.navigate(['/character-create']);
  }

  private openSettings(page: 'theme' | 'language'): void {
    void this.router.navigate(['/settings', page], { state: { returnUrl: this.router.url } });
  }

  logout() {
    this.authService.logout();
  }
}