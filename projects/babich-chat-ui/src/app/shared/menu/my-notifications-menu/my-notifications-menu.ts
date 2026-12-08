import { Component, effect, inject, input, OnDestroy, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { NotificationService } from '../../../services/backend-services/http/notification.service';
import { NotificationUnreadService } from '../../../services/notification-unread.service';
import { INotification } from '../../../models/notification/notification.interface';
import { ApplicationStatus } from '../../../models/economy/application.interface';
import { StatusBadge } from '../../components/status-badge/status-badge';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultListItem } from '../../default-components/default-list-item/default-list-item';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';

@Component({
  selector: 'app-my-notifications-menu',
  templateUrl: './my-notifications-menu.html',
  styleUrl: './my-notifications-menu.scss',
  standalone: true,
  imports: [StatusBadge, DefaultList, DefaultListItem, DefaultButtonComponent],
})
export class NotificationSettingsMenu implements OnDestroy {
  private readonly notificationService = inject(NotificationService);
  private readonly notificationUnreadService = inject(NotificationUnreadService);
  private readonly router = inject(Router);
  private readonly currentChatUserService = inject(CurrentChatUserService);

  /** Закрыть окно уведомлений (после перехода по ссылке). */
  readonly close = output<void>();
  readonly scrollInParent = input(false);

  readonly notifications = signal<INotification[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private liveSub: Subscription | null = null;
  private loadRequestId = 0;

  constructor() {
    effect(() => {
      const characterId = this.currentChatUserService.currentChatUser()?.id;
      this.liveSub?.unsubscribe();
      this.liveSub = null;
      if (!characterId) {
        this.loadRequestId += 1;
        this.notifications.set([]);
        this.loading.set(false);
        return;
      }

      this.load(characterId);
      this.notificationUnreadService.refresh(characterId);
      this.liveSub = this.notificationService.liveFor(characterId).subscribe({
        next: (n) => this.notifications.update((prev) =>
          [n, ...prev.filter((x) => x.id !== n.id)].slice(0, 100)),
        error: () => undefined,
      });
    });
  }

  load(
    characterId = this.currentChatUserService.currentChatUser()?.id,
    onComplete?: () => void,
  ): void {
    if (!characterId) return;
    const requestId = ++this.loadRequestId;
    this.loading.set(true);
    this.error.set(null);
    this.notificationService.list(characterId).subscribe({
      next: (list) => {
        if (requestId !== this.loadRequestId
            || this.currentChatUserService.currentChatUser()?.id !== characterId) return;
        this.notifications.set(list);
        this.loading.set(false);
        onComplete?.();
      },
      error: () => {
        if (requestId !== this.loadRequestId) return;
        this.loading.set(false);
        this.error.set('Не удалось загрузить уведомления');
        onComplete?.();
      },
    });
  }

  markRead(n: INotification): void {
    if (n.read) return;
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;
    this.notificationService.markRead(n.id, characterId).subscribe({
      next: () => {
        if (this.currentChatUserService.currentChatUser()?.id !== characterId) return;
        this.notifications.update((prev) =>
          prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)),
        );
        this.notificationUnreadService.decrement();
      },
    });
  }

  acceptAction(n: INotification): void {
    const wasUnread = !n.read;
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;
    this.notificationService.accept(n.id, characterId).subscribe({
      next: () => {
        if (this.currentChatUserService.currentChatUser()?.id !== characterId) return;
        this.notifications.update((prev) =>
          prev.map((x) =>
            x.id === n.id ? { ...x, read: true, actionStatus: 'ACCEPTED' } : x,
          ),
        );
        if (wasUnread) {
          this.notificationUnreadService.decrement();
        }
      },
    });
  }

  declineAction(n: INotification): void {
    const wasUnread = !n.read;
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;
    this.notificationService.decline(n.id, characterId).subscribe({
      next: () => {
        if (this.currentChatUserService.currentChatUser()?.id !== characterId) return;
        this.notifications.update((prev) =>
          prev.map((x) =>
            x.id === n.id ? { ...x, read: true, actionStatus: 'DECLINED' } : x,
          ),
        );
        if (wasUnread) {
          this.notificationUnreadService.decrement();
        }
      },
    });
  }

  /**
   * Ссылка перехода для уведомления о выборах: `location/:code/feature/:screenId`.
   * Код площади Ленина и id экрана приходят из `data` (бэк не хардкодит их на
   * фронте, а резолвит площадь по району). null — переходить некуда.
   */
  electionLink(n: INotification): string[] | null { // TODO проверить работоспособность
    if (n.notificationType !== 'ELECTION_STARTED') return null;
    const code = n.data?.electionLocationCode;
    const featureId = n.data?.electionFeatureId;
    if (!code || !featureId) return null;
    return ['/chat/location', String(code), 'feature', String(featureId)];
  }

  /** Перейти к экрану выборов и закрыть окно уведомлений. */
  goToElection(n: INotification): void { // TODO проверить работоспособность
    const link = this.electionLink(n);
    if (!link) return;
    this.markRead(n);
    this.close.emit();
    this.router.navigate(link);
  }

  typeLabel(n: INotification): string {
    switch (n.notificationType) {
      case 'ELECTION_STARTED':
        return 'Выборы';
      case 'ELECTION_RESULT':
        return 'Результат выборов';
      case 'APPLICATION_RESULT':
        return 'Заявка';
      default:
        return 'Система';
    }
  }

  /** Статус заявки из контекстных данных (только для APPLICATION_RESULT). */
  statusOf(n: INotification): ApplicationStatus | null {
    const s = n.data?.applicationStatus;
    return s && Object.values(ApplicationStatus).includes(s) ? s : null;
  }

  ngOnDestroy(): void {
    this.liveSub?.unsubscribe();
  }
}