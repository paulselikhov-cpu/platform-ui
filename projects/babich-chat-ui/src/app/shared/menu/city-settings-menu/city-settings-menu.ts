import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CityService } from '../../../services/backend-services/http/city.service';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { CitySettings } from '../../../models/city/city-settings.interface';
import { CityUsersTable } from '../../components/city-users-table/city-users-table';
import { CityLocationsTable } from '../../components/city-locations-table/city-locations-table';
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
import { CityTransactionsTable } from '../../components/city-transactions-table/city-transactions-table';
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
  { key: 'warehouseUnlockRequiredLevel', label: 'Минимальный уровень города для открытия склада', type: 'input', inputType: 'number', min: 1, max: 100 },
  { key: 'warehouseRestockBatchSize', label: 'Единиц каждого товара за пополнение', type: 'input', inputType: 'number', min: 1, max: 1000 },
  { key: 'warehouseRestockCostPercent', label: 'Закупочная цена от цены продажи, %', type: 'input', inputType: 'number', min: 1, max: 100 },
  { key: 'breadRewardQuantity', label: 'Буханок каждому жителю', type: 'input', inputType: 'number', min: 1, max: 1000 },
  { key: 'breadRewardXp', label: 'XP города за выдачу хлеба', type: 'input', inputType: 'number', min: 0, max: 1000 },
  { key: 'breadRewardActivityPercent', label: 'Активность мэра, %', type: 'input', inputType: 'number', min: 0, max: 100 },
  { key: 'breadCooldownHours', label: 'Интервал выдачи хлеба, часов', type: 'input', inputType: 'number', min: 1, max: 168 },
];

@Component({
  selector: 'app-city-settings-menu',
  templateUrl: './city-settings-menu.html',
  styleUrl: './city-settings-menu.scss',
  standalone: true,
  imports: [
    CityUsersTable,
    CityLocationsTable,
    DefaultButtonComponent,
    DefaultGhostButton,
    DefaultTable,
    RouterLink,
    DefaultList,
    ManagementPanelFrame,
    CityTransactionsTable,
  ],
})
export class CitySettingsMenu implements ManagementPanel {
  readonly buttonSize = input<DefaultSize>('m');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cityService = inject(CityService);
  private readonly currentUserService = inject(CurrentChatUserService);
  private readonly tabRouteStore = inject(ChatTabRouteStore);
  private readonly toast = inject(MessageService);

  /** Текущий экран: главное меню или один из разделов. */
  readonly page = signal<Page>(
    this.route.snapshot.data['citySettingsPage'] ?? 'menu',
  );
  readonly totalSteps = 2;

  get title(): string {
    switch (this.page()) {
      case 'menu': return 'Настройки города';
      case 'election': return 'Выборы мэра';
      case 'recall': return 'Обжаловать мэра и запустить переизбрание';
      case 'economy': return 'Экономика города';
      case 'roles': return 'Персонажи города';
      case 'locations': return 'Локации города';
      case 'transactions': return 'Транзакции';
    }
    return 'Настройки города';
  }

  get activeStep(): number {
    return this.page() === 'menu' ? 1 : 2;
  }

  readonly electionColumns = ELECTION_COLUMNS;
  readonly recallColumns = RECALL_COLUMNS;
  readonly economyColumns = ECONOMY_COLUMNS;

  readonly form = signal<CitySettings | null>(null);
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

  /** id выбранного города (используется и в шаблоне). */
  cityId(): number | null {
    return this.currentUserService.selectedCityId();
  }

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.page.set(data['citySettingsPage'] ?? 'menu');
    });

    const cityId = this.cityId();
    if (cityId == null) {
      this.loading.set(false);
      this.message.set({ kind: 'error', text: 'Город не выбран' });
      return;
    }
    this.cityService.getSettings(cityId).subscribe({
      next: (s) => {
        this.form.set(s);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.message.set({
          kind: 'error',
          text: 'Не удалось загрузить настройки города',
        });
      },
    });
  }

  backToMenu(): void {
    this.message.set(null);
    const target = this.page() === 'menu'
      ? this.tabRouteStore.consumeCitySettingsReturnRoute() ?? '/chat/me'
      : '/chat/city/info/settings';
    this.router.navigateByUrl(target);
  }

  save(): void {
    const cityId = this.cityId();
    const form = this.form();
    if (cityId == null || form == null) return;

    this.saving.set(true);
    this.message.set(null);
    this.cityService.updateSettings(cityId, form).subscribe({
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
