import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DistrictService } from '../../../services/backend-services/http/district.service';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { DistrictSettings } from '../../../models/district/district-settings.interface';
import { DistrictUsersTable } from '../../components/district-users-table/district-users-table';
import { DistrictLocationsTable } from '../../components/district-locations-table/district-locations-table';
import { ChatRole } from '../../../models/chatUser/chatUser.interface';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultGhostButton } from '../../default-components/default-ghost-button/default-ghost-button';
import {
  DefaultTable,
  DTCellChange,
  DTColumn,
} from '../../default-components/default-table/default-table.component';
import { DefaultList } from '../../default-components/default-list/default-list';
import { MessageService } from '../../../services/message.service';
import { DistrictTransactionsTable } from '../../components/district-transactions-table/district-transactions-table';
import type { ManagementPanel } from '../../components/management-panel/management-panel.interface';
import { ManagementPanelFrame } from '../../components/management-panel/management-panel';
import type { DefaultSize } from '../../default-components/default-base';
import { ChatTabRouteStore } from '../../nav/chat-tab-route.store';

type Page = 'menu' | 'election' | 'recall' | 'economy' | 'roles' | 'locations' | 'transactions';

const ELECTION_COLUMNS: DTColumn[] = [
  {
    key: 'electionDurationHours',
    label: 'Длительность, часов',
    type: 'input',
    inputType: 'number',
    min: 1,
  },
  {
    key: 'electionAliveWindowDays',
    label: 'Считается живым, если заходил за (суток)',
    type: 'input',
    inputType: 'number',
    min: 1,
  },
  {
    key: 'electionQuorumPercent',
    label: 'Кворум, %',
    type: 'input',
    inputType: 'number',
    min: 1,
    max: 100,
  },
  {
    key: 'electionMaxCandidates',
    label: 'Число слотов кандидатов',
    type: 'input',
    inputType: 'number',
    min: 1,
    max: 10,
  },
];

const RECALL_COLUMNS: DTColumn[] = [
  {
    key: 'recallDurationHours',
    label: 'Длительность, часов',
    type: 'input',
    inputType: 'number',
    min: 1,
  },
  {
    key: 'recallAliveWindowDays',
    label: 'Считается живым, если заходил за (суток)',
    type: 'input',
    inputType: 'number',
    min: 1,
  },
  {
    key: 'recallQuorumPercent',
    label: 'Кворум, %',
    type: 'input',
    inputType: 'number',
    min: 1,
    max: 100,
  },
];

const ECONOMY_COLUMNS: DTColumn[] = [
  { key: 'shopUnlockCost', label: 'Открытие магазина, монет', type: 'input', inputType: 'number', min: 0 },
  { key: 'shopTaxPercent', label: 'Налог с кассы магазина, %', type: 'input', inputType: 'number', min: 0, max: 100 },
  { key: 'shopTaxCooldownHours', label: 'Интервал сбора налогов магазина, часов', type: 'input', inputType: 'number', min: 1, max: 168 },
  { key: 'warehouseUnlockCost', label: 'Открытие склада, монет', type: 'input', inputType: 'number', min: 0 },
  { key: 'warehouseUnlockRequiredLevel', label: 'Минимальный уровень района для открытия склада', type: 'input', inputType: 'number', min: 1, max: 100 },
  { key: 'warehouseRestockBatchSize', label: 'Единиц каждого товара за пополнение', type: 'input', inputType: 'number', min: 1, max: 1000 },
  { key: 'warehouseRestockCostPercent', label: 'Закупочная цена от цены продажи, %', type: 'input', inputType: 'number', min: 1, max: 100 },
  { key: 'breadRewardQuantity', label: 'Буханок каждому жителю', type: 'input', inputType: 'number', min: 1, max: 1000 },
  { key: 'breadRewardXp', label: 'XP района за выдачу хлеба', type: 'input', inputType: 'number', min: 0, max: 1000 },
  { key: 'breadRewardActivityPercent', label: 'Активность мэра, %', type: 'input', inputType: 'number', min: 0, max: 100 },
  { key: 'breadCooldownHours', label: 'Интервал выдачи хлеба, часов', type: 'input', inputType: 'number', min: 1, max: 168 },
];

@Component({
  selector: 'app-district-settings-menu',
  templateUrl: './district-settings-menu.html',
  styleUrl: './district-settings-menu.scss',
  standalone: true,
  imports: [
    DistrictUsersTable,
    DistrictLocationsTable,
    DefaultButtonComponent,
    DefaultGhostButton,
    DefaultTable,
    RouterLink,
    DefaultList,
    ManagementPanelFrame,
    DistrictTransactionsTable,
  ],
})
export class DistrictSettingsMenu implements ManagementPanel {
  readonly buttonSize = input<DefaultSize>('m');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly districtService = inject(DistrictService);
  private readonly currentUserService = inject(CurrentChatUserService);
  private readonly tabRouteStore = inject(ChatTabRouteStore);
  private readonly toast = inject(MessageService);

  /** Текущий экран: главное меню или один из разделов. */
  readonly page = signal<Page>(
    this.route.snapshot.data['districtSettingsPage'] ?? 'menu',
  );
  readonly totalSteps = 2;

  get title(): string {
    switch (this.page()) {
      case 'menu': return 'Настройки района';
      case 'election': return 'Выборы мэра';
      case 'recall': return 'Обжаловать мэра и запустить переизбрание';
      case 'economy': return 'Экономика района';
      case 'roles': return 'Персонажи района';
      case 'locations': return 'Локации района';
      case 'transactions': return 'Транзакции';
    }
    return 'Настройки района';
  }

  get activeStep(): number {
    return this.page() === 'menu' ? 1 : 2;
  }

  readonly electionColumns = ELECTION_COLUMNS;
  readonly recallColumns = RECALL_COLUMNS;
  readonly economyColumns = ECONOMY_COLUMNS;

  readonly form = signal<DistrictSettings | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly message = signal<{ kind: 'error' | 'ok'; text: string } | null>(
    null,
  );

  readonly isAdmin = computed(
    () => this.currentUserService.currentChatUser()?.role === ChatRole.ADMIN,
  );

  readonly settingsItems = computed(() => {
    const f = this.form();
    return f ? [f] : [];
  });

  onCellChange(change: DTCellChange): void {
    this.form.update((f) => (f ? { ...f, [change.key]: change.value } : f));
  }

  /** id выбранного района (используется и в шаблоне). */
  districtId(): number | null {
    return this.currentUserService.selectedDistrictId();
  }

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.page.set(data['districtSettingsPage'] ?? 'menu');
    });

    const districtId = this.districtId();
    if (districtId == null) {
      this.loading.set(false);
      this.message.set({ kind: 'error', text: 'Район не выбран' });
      return;
    }
    this.districtService.getSettings(districtId).subscribe({
      next: (s) => {
        this.form.set(s);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.message.set({
          kind: 'error',
          text: 'Не удалось загрузить настройки района',
        });
      },
    });
  }

  backToMenu(): void {
    this.message.set(null);
    const target = this.page() === 'menu'
      ? this.tabRouteStore.consumeDistrictSettingsReturnRoute() ?? '/chat/me'
      : '/chat/district/info/settings';
    this.router.navigateByUrl(target);
  }

  save(): void {
    const districtId = this.districtId();
    const form = this.form();
    if (districtId == null || form == null) return;

    this.saving.set(true);
    this.message.set(null);
    this.districtService.updateSettings(districtId, form).subscribe({
      next: (saved) => {
        this.form.set(saved);
        this.saving.set(false);
        this.message.set({ kind: 'ok', text: 'Настройки сохранены' });
        this.toast.success('Настройки сохранены');
      },
      error: (error) => {
        this.saving.set(false);
        this.message.set({
          kind: 'error',
          text: 'Не удалось сохранить настройки',
        });
        this.toast.error(error?.error?.message ?? 'Не удалось сохранить настройки');
      },
    });
  }
}
