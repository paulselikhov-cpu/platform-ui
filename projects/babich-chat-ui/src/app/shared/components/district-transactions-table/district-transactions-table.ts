import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultInput } from '../../default-components/default-input/default-input.component';
import { DefaultSelect, DefaultSelectOption } from '../../default-components/default-select/default-select';
import {
  DefaultTable,
  DTColumn,
  DTItem,
} from '../../default-components/default-table/default-table.component';
import { DistrictTransactionItem } from '../../../models/district/district-transaction.interface';
import { DistrictService } from '../../../services/backend-services/http/district.service';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';

type PageSize = 5 | 20 | 50;

const PAGE_SIZE_STORAGE_KEY = 'babich-chat-district-transactions-page-size';
const DEFAULT_PAGE_SIZE: PageSize = 5;

const PAGE_SIZE_OPTIONS: DefaultSelectOption[] = [
  { value: 5, label: '5' },
  { value: 20, label: '20' },
  { value: 50, label: '50' },
];

function isPageSize(value: number): value is PageSize {
  return value === 5 || value === 20 || value === 50;
}

function readPageSize(): PageSize {
  const savedValue = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
  return isPageSize(savedValue) ? savedValue : DEFAULT_PAGE_SIZE;
}

const REASON_OPTIONS: DefaultSelectOption[] = [
  { value: '', label: 'Все причины' },
  { value: 'WORK_SHIFT', label: 'Рабочая смена' },
  { value: 'BUY_FIRST_LOCATION', label: 'Покупка первой локации' },
  { value: 'LOCATION_CREATE', label: 'Создание локации' },
  { value: 'LOCATION_EXTEND_ROOM', label: 'Добавление комнаты' },
  { value: 'GANG_TRIBUTE', label: 'Взнос группировке' },
  { value: 'GANG_TREASURY_INCOME', label: 'Доход казны' },
  { value: 'POLICE_FINE', label: 'Штраф полиции' },
  { value: 'POLICE_GANG_CATCH', label: 'Награда полиции' },
  { value: 'BANK_DEPOSIT_OPEN', label: 'Открытие вклада' },
  { value: 'BANK_INTEREST', label: 'Проценты по вкладу' },
  { value: 'BANK_FEE_TO_TREASURY', label: 'Комиссия банку' },
  { value: 'MARKET_STALL_RENT', label: 'Аренда прилавка' },
  { value: 'MARKET_SALE', label: 'Продажа на рынке' },
  { value: 'ESCORT_SESSION', label: 'Сессия эскорта' },
  { value: 'THEFT_SUCCESS', label: 'Успешная кража' },
  { value: 'SHOP_PURCHASE', label: 'Покупка в магазине' },
];

const REASON_LABELS = new Map(
  REASON_OPTIONS.filter((option) => option.value !== '')
    .map((option) => [String(option.value), option.label]),
);

const COLUMNS: DTColumn[] = [
  { key: 'characterName', label: 'Персонаж', width: '150px' },
  { key: 'createdAt', label: 'Дата и время', width: '160px' },
  { key: 'username', label: 'Аккаунт', width: '140px' },
  { key: 'resourceType', label: 'Ресурс', width: '90px' },
  { key: 'amount', label: 'Изменение', width: '110px' },
  { key: 'reason', label: 'Причина', width: '180px' },
  { key: 'relatedEntity', label: 'Связанная сущность', width: '170px' },
];

@Component({
  selector: 'app-district-transactions-table',
  standalone: true,
  imports: [DefaultButtonComponent, DefaultInput, DefaultSelect, DefaultTable],
  templateUrl: './district-transactions-table.html',
  styleUrl: './district-transactions-table.scss',
})
export class DistrictTransactionsTable {
  readonly districtId = input.required<number>();

  private readonly districtService = inject(DistrictService);
  private readonly currentChatUserService = inject(CurrentChatUserService);

  readonly columns = COLUMNS;
  readonly reasonOptions = REASON_OPTIONS;
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageSize = signal(readPageSize());
  readonly resourceOptions: DefaultSelectOption[] = [
    { value: '', label: 'Все ресурсы' },
    { value: 'COIN', label: 'Монеты' },
    { value: 'XP_USER', label: 'XP' },
  ];
  readonly directionOptions: DefaultSelectOption[] = [
    { value: '', label: 'Любое направление' },
    { value: 'INCOME', label: 'Начисление' },
    { value: 'EXPENSE', label: 'Списание' },
  ];

  readonly dateFrom = signal(this.dateDaysAgo(30));
  readonly dateTo = signal(this.localDate(new Date()));
  readonly characterQuery = signal('');
  readonly resourceType = signal('');
  readonly reason = signal('');
  readonly direction = signal<'' | 'INCOME' | 'EXPENSE'>('');
  readonly relatedEntityId = signal('');

  readonly items = signal<DTItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly page = signal(0);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);

  private requestSequence = 0;

  constructor() {
    effect(() => {
      const districtId = this.districtId();
      const characterId = this.currentChatUserService.currentChatUser()?.id;
      if (characterId != null) {
        untracked(() => this.load(districtId, characterId, 0));
      }
    });
  }

  applyFilters(): void {
    this.load(this.districtId(), this.currentChatUserService.currentChatUser()?.id, 0);
  }

  previousPage(): void {
    if (this.page() > 0) {
      this.load(this.districtId(), this.currentChatUserService.currentChatUser()?.id, this.page() - 1);
    }
  }

  nextPage(): void {
    if (this.page() + 1 < this.totalPages()) {
      this.load(this.districtId(), this.currentChatUserService.currentChatUser()?.id, this.page() + 1);
    }
  }

  setResourceType(value: string | number): void {
    this.resourceType.set(String(value));
  }

  setReason(value: string | number): void {
    this.reason.set(String(value));
  }

  setDirection(value: string | number): void {
    this.direction.set(value === 'INCOME' || value === 'EXPENSE' ? value : '');
  }

  setPageSize(value: string | number): void {
    const pageSize = Number(value);
    if (!isPageSize(pageSize)) return;
    if (pageSize === this.pageSize()) return;

    this.pageSize.set(pageSize);
    localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(pageSize));
    this.load(this.districtId(), this.currentChatUserService.currentChatUser()?.id, 0);
  }

  private load(districtId: number, characterId: number | undefined, page: number): void {
    const requestId = ++this.requestSequence;
    this.loading.set(false);
    if (characterId == null) {
      this.items.set([]);
      this.totalElements.set(0);
      this.totalPages.set(0);
      this.error.set('Не удалось определить текущего персонажа');
      return;
    }

    const relatedId = this.relatedEntityId().trim();
    let parsedRelatedId: number | undefined;
    if (relatedId) {
      parsedRelatedId = Number(relatedId);
    }
    if (
      relatedId
      && (parsedRelatedId == null || !Number.isSafeInteger(parsedRelatedId) || parsedRelatedId < 1)
    ) {
      this.items.set([]);
      this.totalElements.set(0);
      this.totalPages.set(0);
      this.error.set('Укажите корректный ID связанной сущности');
      return;
    }
    if (this.dateFrom() && this.dateTo() && this.dateFrom() > this.dateTo()) {
      this.items.set([]);
      this.totalElements.set(0);
      this.totalPages.set(0);
      this.error.set('Дата начала не может быть позже даты окончания');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.districtService.getTransactions(districtId, characterId, {
      from: this.dateFrom() || undefined,
      to: this.dateTo() || undefined,
      characterQuery: this.characterQuery().trim() || undefined,
      resourceType: this.resourceType() || undefined,
      reason: this.reason() || undefined,
      direction: this.direction() || undefined,
      relatedEntityId: parsedRelatedId,
      page,
      size: this.pageSize(),
    }).subscribe({
      next: (result) => {
        if (requestId !== this.requestSequence) return;
        this.items.set(result.items
          .slice(0, this.pageSize())
          .map((item) => this.toRow(item)));
        this.page.set(result.page);
        this.totalElements.set(result.totalElements);
        this.totalPages.set(Math.ceil(result.totalElements / this.pageSize()));
        this.loading.set(false);
      },
      error: (error: unknown) => {
        if (requestId !== this.requestSequence) return;
        this.items.set([]);
        this.totalElements.set(0);
        this.totalPages.set(0);
        this.loading.set(false);
        this.error.set(this.errorMessage(error));
      },
    });
  }

  private errorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Не удалось загрузить транзакции района';
    }
    if (error.status === 0) {
      return 'Сервер недоступен. Проверьте подключение и повторите попытку.';
    }
    if (error.status === 401 || error.status === 403) {
      return `Нет доступа к транзакциям района (HTTP ${error.status})`;
    }
    if (error.status < 500 && error.error && typeof error.error === 'object' && 'message' in error.error) {
      const message = error.error.message;
      if (typeof message === 'string' && message.trim()) {
        return `Не удалось загрузить транзакции района: ${message}`;
      }
    }
    return `Не удалось загрузить транзакции района (HTTP ${error.status})`;
  }

  private toRow(item: DistrictTransactionItem): DTItem {
    const unit = item.resourceType === 'COIN' ? 'монет' : 'XP';
    const amount = new Intl.NumberFormat('ru-RU').format(item.amount);
    const signedAmount = item.amount > 0 ? `+${amount}` : amount;

    return {
      id: item.id,
      characterName: item.characterName,
      createdAt: this.formatCreatedAt(item.createdAt),
      username: item.username,
      resourceType: item.resourceType === 'COIN'
        ? 'Монеты'
        : item.resourceType === 'XP_USER'
          ? 'XP'
          : item.resourceType,
      amount: `${signedAmount} ${unit}`,
      reason: REASON_LABELS.get(item.reason) ?? item.reason,
      relatedEntity: item.relatedEntityId == null
        ? '—'
        : item.reason === 'SHOP_PURCHASE'
          ? `Магазин #${item.relatedEntityId}`
          : `#${item.relatedEntityId}`,
    };
  }

  private formatCreatedAt(value: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value);
    if (!match) {
      return value;
    }

    return `${match[3]}.${match[2]}.${match[1]} ${match[4]}:${match[5]}:${match[6]}`;
  }

  private dateDaysAgo(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return this.localDate(date);
  }

  private localDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
