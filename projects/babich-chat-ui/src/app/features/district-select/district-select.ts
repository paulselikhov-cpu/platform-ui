import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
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
 * 2. Пользователь кликает на район → он становится "выбранным"
 * 3. Для выбранного района проверяется наличие персонажа (ChatUser)
 * 4. Если персонаж есть — карточка района показывает его профиль + кнопка «Войти»
 * 5. Если персонажа нет — карточка района показывает кнопку «Создать персонажа»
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
  private route = inject(ActivatedRoute);
  private districtService = inject(DistrictService);
  private chatUserService = inject(ChatUserService);
  private currentChatUserService = inject(CurrentChatUserService);
  private authService = inject(AuthService);
  readonly isChangingDistrict =
    this.route.snapshot.queryParamMap.get('changeDistrict') === 'true';
  readonly menuItems: RoomMenuItem[] = [
    { id: 'logout', icon: '🚪', label: 'Выход', danger: true, run: () => this.logout() },
  ];

  districts = signal<District[]>([]);
  loading = signal(true);

  /** Район, который пользователь выбрал кликом */
  selectedDistrict = signal<District | null>(null);

  /** Персонаж в выбранном районе (null = ещё не загружали или не найден) */
  characterForSelected = signal<IChatUser | null>(null);
  /** Статус загрузки персонажа */
  checkingCharacter = signal(false);
  /** Блокирует выбор района после успешной проверки персонажа */
  characterLookupComplete = signal(false);

  ngOnInit() {
    this.districtService.getAllDistricts().subscribe({
      next: (districts) => {
        this.districts.set(districts);
        this.loading.set(false);

        // При обычном входе восстанавливаем район; смена района начинается с чистого выбора.
        const savedDistrictId = this.currentChatUserService.selectedDistrictId();
        if (savedDistrictId && !this.isChangingDistrict) {
          const saved = districts.find(d => d.id === savedDistrictId);
          if (saved) {
            this.onDistrictSelected(saved);
          }
        }
      },
      error: () => this.loading.set(false)
    });
  }

  /**
   * Обработчик клика по карточке района.
   */
  selectDistrict(district: District) {
    if (this.characterLookupComplete() && !this.isChangingDistrict) {
      return;
    }

    this.onDistrictSelected(district);
  }

  /**
   * Устанавливает район как выбранный, сохраняет districtId, загружает персонажа.
   */
  private onDistrictSelected(district: District) {
    this.selectedDistrict.set(district);
    this.characterLookupComplete.set(false);
    this.currentChatUserService.setDistrictId(district.id);
    this.loadCharacterForDistrict(district.id);
  }

  /**
   * Загружает персонажа для района через API.
   */
  private loadCharacterForDistrict(districtId: number) {
    this.checkingCharacter.set(true);
    this.characterForSelected.set(null);

    const authUser = this.authService.currentUser();
    if (!authUser?.userId) {
      this.checkingCharacter.set(false);
      return;
    }

    this.chatUserService.getChatUserByUserIdAndDistrict(authUser.userId, districtId).subscribe({
      next: (chatUser) => {
        if (this.selectedDistrict()?.id !== districtId) {
          return;
        }

        this.characterForSelected.set(chatUser ?? null);
        this.characterLookupComplete.set(true);
        this.checkingCharacter.set(false);
      },
      error: () => {
        if (this.selectedDistrict()?.id !== districtId) {
          return;
        }

        this.characterForSelected.set(null);
        this.characterLookupComplete.set(false);
        this.checkingCharacter.set(false);
      }
    });
  }

  /** Вход в игру с существующим персонажем */
  enterDistrict() {
    this.router.navigate(['/chat']);
  }

  /** Создать персонажа в выбранном районе */
  createCharacter() {
    this.router.navigate(['/character-create']);
  }

  logout() {
    this.authService.logout();
  }
}