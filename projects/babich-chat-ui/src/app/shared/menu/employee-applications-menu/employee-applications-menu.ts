import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApplicationService } from '../../../services/backend-services/http/application.service';
import { MessageService } from '../../../services/message.service';
import { IApplication, ApplicationType, ApplicationStatus, APPLICATION_TYPE_LABELS } from '../../../models/economy/application.interface';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultSelect, DefaultSelectOption } from '../../default-components/default-select/default-select';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';


const FILTER_ALL = 'ALL';
const APPLICATION_TYPE_IDS: ReadonlySet<string> = new Set(Object.values(ApplicationType));

function isApplicationType(value: string): value is ApplicationType {
  return APPLICATION_TYPE_IDS.has(value);
}

/**
 * Меню сотрудника мэрии «Гражданские заявки».
 * - Список всех заявок с фильтром по типу
 * - Кнопки «Одобрить» (зелёная) / «Отклонить» (красная)
 * - Для REGISTER_PASSPORT при одобрении вызывается API approveApplication
 *   (только сотрудник мэрии — ADMIN/MODERATOR; обычный пользователь видит ошибку)
 */
@Component({
  selector: 'app-employee-applications-menu',
  imports: [CommonModule, DefaultButtonComponent, DefaultList, DefaultSelect],
  templateUrl: './employee-applications-menu.html',
  styleUrl: './employee-applications-menu.scss',
  standalone: true,
})
export class EmployeeApplicationsMenu {
  private readonly applicationService = inject(ApplicationService);
  private readonly toast = inject(MessageService);
  private readonly currentChatUserService = inject(CurrentChatUserService);

  readonly applications = signal<IApplication[]>([]);
  readonly loading = signal(false);
  readonly selectedType = signal<ApplicationType | 'ALL'>(FILTER_ALL);
  readonly pendingStatus = ApplicationStatus.PENDING;
  readonly filterOptions: DefaultSelectOption[] = [
    { value: FILTER_ALL, label: 'Все' },
    ...Object.entries(APPLICATION_TYPE_LABELS).map(([value, label]) => ({ value, label })),
  ];
  private loadRequestId = 0;

  /** Отфильтрованные заявки. */
  readonly filtered = computed(() => {
    const type = this.selectedType();
    if (type === FILTER_ALL) return this.applications();
    return this.applications().filter((a) => a.type === type);
  });

  constructor() {
    effect(() => {
      if (this.currentChatUserService.currentChatUser()?.id) {
        this.load();
      } else {
        this.applications.set([]);
        this.loading.set(false);
      }
    });
  }

  load(): void {
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    const requestId = ++this.loadRequestId;
    if (!characterId) {
      this.applications.set([]);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.applicationService.getAllApplications(characterId).subscribe({
      next: (apps) => {
        if (requestId !== this.loadRequestId) return;
        this.applications.set(apps);
        this.loading.set(false);
      },
      error: () => {
        if (requestId !== this.loadRequestId) return;
        this.toast.error('Не удалось загрузить гражданские заявки');
        this.loading.set(false);
      },
    });
  }

  setFilter(value: string): void {
    if (value === FILTER_ALL || isApplicationType(value)) {
      this.selectedType.set(value);
    }
  }

  typeLabel(type: ApplicationType): string {
    return APPLICATION_TYPE_LABELS[type] ?? type;
  }

  statusLabel(status: ApplicationStatus): string {
    if (status === ApplicationStatus.PENDING) return 'В ожидании';
    if (status === ApplicationStatus.APPROVED) return 'Одобрено';
    return 'Отклонено';
  }

  /** Одобрить (зелёная кнопка). Для REGISTER_PASSPORT — реальный API. */
  approve(app: IApplication): void {
    if (app.status !== ApplicationStatus.PENDING) {
      this.toast.warning('Заявка уже обработана');
      return;
    }
    this.loading.set(true);
    this.applicationService.approveApplication(app.id).subscribe({
      next: (updated: IApplication) => {
        this.loading.set(false);
        if (updated.status === ApplicationStatus.APPROVED) {
          this.toast.success(`Заявка #${app.id} одобрена. ${updated.resultMessage ?? ''}`);
          this.load(); // обновить список
        } else {
          this.toast.error(`Не удалось одобрить: ${updated.resultMessage ?? ''}`);
        }
      },
      error: (err: any) => {
        this.loading.set(false);
        const msg = err?.error?.message ?? 'Ошибка';
        if (err?.status === 403) {
          this.toast.noAccessMessage();
        } else {
          this.toast.error(`Не удалось одобрить заявку: ${msg}`);
        }
      },
    });
  }

  /** Отклонить (синяя кнопка). Реальный API — только для сотрудника мэрии. */
  reject(app: IApplication): void {
    if (app.status !== ApplicationStatus.PENDING) {
      this.toast.warning('Заявка уже обработана');
      return;
    }
    this.loading.set(true);
    this.applicationService.rejectApplication(app.id).subscribe({
      next: (updated: IApplication) => {
        this.loading.set(false);
        if (updated.status === ApplicationStatus.REJECTED) {
          this.toast.success(`Заявка #${app.id} отклонена`);
          this.load(); // обновить список
        } else {
          this.toast.error(`Не удалось отклонить: ${updated.resultMessage ?? ''}`);
        }
      },
      error: (err: any) => {
        this.loading.set(false);
        const msg = err?.error?.message ?? 'Ошибка';
        if (err?.status === 403) {
          this.toast.noAccessMessage();
        } else {
          this.toast.error(`Не удалось отклонить заявку: ${msg}`);
        }
      },
    });
  }
}