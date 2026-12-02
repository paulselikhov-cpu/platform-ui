import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  IChatUser,
} from '../../../models/chatUser/chatUser.interface';
import { ChatUserService } from '../../../services/backend-services/http/chat-user.service';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { MessageService } from '../../../services/message.service';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultTable,DTCellChange } from '../../default-components/default-table/default-table.component';
import { MobileTabBarActionService } from '../mobile/mobile-tab-bar/mobile-tab-bar-action.service';
import { Editable, EditableKey, userTableColumns } from './district-users-table.const';

/**
 * Универсальная админская таблица персонажей района
 */
@Component({
  selector: 'app-district-users-table',
  standalone: true,
  templateUrl: './district-users-table.html',
  styleUrl: './district-users-table.scss',
  imports: [DefaultButtonComponent, DefaultTable, DefaultTable],
})
export class DistrictUsersTable {
  readonly districtId = input.required<number>();

  private readonly chatUserService = inject(ChatUserService);
  private readonly currentUserService = inject(CurrentChatUserService);
  private readonly messageService = inject(MessageService);
  private readonly mobileTabBarAction = inject(MobileTabBarActionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly characters = signal<IChatUser[]>([]);
  readonly query = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly columns = userTableColumns;

  /** Снимок исходных значений при загрузке — для определения изменений. */
  private readonly originals = signal(new Map<number, Editable>());
  private loadedDistrict: number | null = null;

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.characters();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.characterName.toLowerCase().includes(q) ||
        (c.username?.toLowerCase() ?? '').includes(q),
    );
  });

  readonly hasChanges = computed(() => this.changedCharacters().length > 0);

  private readonly changedCharacters = computed(() =>
    this.characters().filter((c) => this.isChanged(c)),
  );

  constructor() {
    effect(() => {
      if (!this.hasChanges()) {
        this.mobileTabBarAction.clearAction();
        return;
      }

      this.mobileTabBarAction.setAction({
        label: 'Сохранить',
        disabled: this.saving(),
        execute: () => this.save(),
      });
    });
    this.destroyRef.onDestroy(() => this.mobileTabBarAction.clearAction());

    effect(() => {
      const id = this.districtId();
      if (id != null && id !== this.loadedDistrict) {
        this.loadedDistrict = id;
        this.load();
      }
    });
  }

  load(): void {
    this.loading.set(true);
    this.chatUserService.getDistrictCharacters(this.districtId()).subscribe({
      next: (list) => {
        this.characters.set(list);
        this.originals.set(new Map(list.map((c) => [c.id, this.pickEditable(c)])));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.error('Не удалось загрузить персонажей района');
      },
    });
  }

  private pickEditable(c: IChatUser): Editable {
    return {
      role: c.role,
      profession: c.profession,
      gameStatus: c.gameStatus,
      coinBalance: c.coinBalance,
      energy: c.energy,
      rating: c.rating,
      xpUser: c.xpUser,
    };
  }

  private isChanged(c: IChatUser): boolean {
    const orig = this.originals().get(c.id);
    if (!orig) return false;
    const cur = this.pickEditable(c);
    return (
      orig.role !== cur.role ||
      orig.profession !== cur.profession ||
      orig.gameStatus !== cur.gameStatus ||
      orig.coinBalance !== cur.coinBalance ||
      orig.energy !== cur.energy ||
      orig.rating !== cur.rating ||
      orig.xpUser !== cur.xpUser
    );
  }

  /** Обновить одно значение в рабочей копии персонажа. */
  private setField(c: IChatUser, key: EditableKey, value: unknown): void {
    this.characters.update((list) =>
      list.map((x) => (x.id === c.id ? { ...x, [key]: value } : x)),
    );
  }

  onCellChange(change: DTCellChange): void {
    this.setField(
      change.item as IChatUser,
      change.key as EditableKey,
      change.value,
    );
  }

  save(): void {
    const changed = this.changedCharacters();
    if (changed.length === 0) return;

    this.saving.set(true);
    this.applyNext(changed, 0);
  }

  private applyNext(chars: IChatUser[], index: number): void {
    if (index >= chars.length) {
      this.saving.set(false);
      this.originals.set(
        new Map(this.characters().map((c) => [c.id, this.pickEditable(c)])),
      );
      this.messageService.success('Успешно сохранено');
      this.refreshOwnIfNeeded(chars);
      this.load();
      return;
    }
    const c = chars[index];
    this.chatUserService
      .updateCharacterSettings(c.id, {
        role: c.role,
        profession: c.profession,
        gameStatus: c.gameStatus,
        coinBalance: c.coinBalance,
        energy: c.energy,
        rating: c.rating,
        xpUser: c.xpUser,
      })
      .subscribe({
        next: () => this.applyNext(chars, index + 1),
        error: () => {
          this.saving.set(false);
          this.messageService.error('Ошибка сохранения');
        },
      });
  }

  /** Если среди сохранённых есть текущий персонаж — перезагружаем его профиль (панель обновится без F5). */
  private refreshOwnIfNeeded(chars: IChatUser[]): void {
    const ownId = this.currentUserService.currentChatUser()?.id;
    if (ownId != null && chars.some((c) => c.id === ownId)) {
      this.currentUserService.refresh();
    }
  }
}
