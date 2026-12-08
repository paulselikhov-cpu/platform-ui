import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, interval, merge, switchMap } from 'rxjs';
import { LocationFeature } from '../../../location-feature.interface';
import { CurrentChatUserService } from '../../../../../services/current-chat-user.service';
import { MayorEngineService } from '../../../../../services/backend-services/http/mayor-engine.service';
import { MayorEngineOverview } from '../../../../../models/district/mayor-engine.interface';
import { CivicRole } from '../../../../../models/chatUser/chatUser.interface';
import { CityHallFeature } from '../../city-hall.feature';
import { ConfirmModal, type ConfirmModalConfig } from '../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../shared/default-components/default-button/default-button';
import { DefaultCard } from '../../../../../shared/default-components/default-card/default-card';
import { PullToRefresh } from '../../../../../shared/components/pull-to-refresh/pull-to-refresh';
import { MessageService } from '../../../../../services/message.service';

@Component({
  selector: 'app-mayor-engine-view',
  imports: [ConfirmModal, DatePipe, DecimalPipe, DefaultButtonComponent, DefaultCard, PullToRefresh],
  templateUrl: './mayor-engine.view.html',
  styleUrl: './mayor-engine.view.scss',
})
export class MayorEngineView {
  private static readonly ACTIVITY_WINDOW_MS = 24 * 60 * 60 * 1_000;

  readonly feature = input.required<LocationFeature>();
  readonly f = computed(() => this.feature() as CityHallFeature);
  readonly overview = signal<MayorEngineOverview | null>(null);
  readonly loading = signal(true);
  readonly pullRefreshing = signal(false);
  readonly levelUpLoading = signal(false);
  readonly isLevelUpConfirmOpen = signal(false);
  readonly error = signal<string | null>(null);
  readonly activityNow = signal(Date.now());

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly mayorEngineService = inject(MayorEngineService);
  private readonly toast = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshRequests = new Subject<void>();

  readonly activityPercent = computed(() => {
    const data = this.overview();
    if (!data) return 0;
    const updatedAt = data.mayorActivityUpdatedAt
      ? Date.parse(data.mayorActivityUpdatedAt)
      : this.activityNow();
    const elapsedMs = Math.max(0, this.activityNow() - updatedAt);
    return Math.max(0, data.mayorActivityPercent - elapsedMs * 100 / MayorEngineView.ACTIVITY_WINDOW_MS);
  });

  readonly currentLevel = computed(() => {
    const overview = this.overview();
    return overview?.levels.find((level) => level.levelNumber === overview.districtLevel) ?? null;
  });

  readonly levelUpConfirmConfig = computed<ConfirmModalConfig>(() => {
    const data = this.overview();
    if (!data || data.nextLevelNumber === null || data.nextLevelUpgradeCost === null) {
      return {
        title: 'Повышение уровня района',
        message: 'Следующий уровень района недоступен.',
        confirmText: 'Перейти',
        confirmDanger: false,
      };
    }

    return {
      title: 'Повышение уровня района',
      message: `Подтвердите переход района на уровень ${data.nextLevelNumber}. Из казны мэрии будет списано <b>${data.nextLevelUpgradeCost} монет</b>.`,
      confirmText: 'Перейти',
      cancelText: 'Отмена',
      confirmDanger: false,
    };
  });

  constructor() {
    interval(1_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.activityNow.set(Date.now()));

    merge(interval(30_000), this.refreshRequests)
      .pipe(
        switchMap(() => {
          const districtId = this.currentUser.currentChatUser()?.districtId;
          if (!districtId || this.currentUser.currentChatUser()?.civicRole !== CivicRole.MAYOR) {
            this.loading.set(false);
            this.pullRefreshing.set(false);
            return EMPTY;
          }

          this.loading.set(true);
          this.error.set(null);
          return this.mayorEngineService.getOverview(districtId).pipe(
            catchError((error: HttpErrorResponse) => {
              this.loading.set(false);
              this.pullRefreshing.set(false);
              this.error.set(
                error.error?.message ?? 'Не удалось получить данные районной системы',
              );
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((overview) => {
        this.overview.set(overview);
        this.loading.set(false);
        this.pullRefreshing.set(false);
      });

    effect(() => {
      if (this.currentUser.currentChatUser()?.civicRole === CivicRole.MAYOR) {
        this.refreshRequests.next();
      }
    });
  }

  refresh(): void {
    this.refreshRequests.next();
  }

  onPullRefresh(): void {
    if (this.loading() || this.pullRefreshing()) return;
    this.pullRefreshing.set(true);
    this.refresh();
  }

  requestLevelUp(): void {
    if (this.overview()?.canLevelUp) {
      this.isLevelUpConfirmOpen.set(true);
    }
  }

  confirmLevelUp(): void {
    const data = this.overview();
    if (!data?.canLevelUp || data.nextLevelNumber === null || this.levelUpLoading()) return;

    this.levelUpLoading.set(true);
    this.mayorEngineService
      .levelUp(data.districtId, data.nextLevelNumber)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.levelUpLoading.set(false)),
      )
      .subscribe({
        next: (overview) => {
          this.isLevelUpConfirmOpen.set(false);
          this.overview.set(overview);
          this.toast.success(`Район перешёл на уровень ${overview.districtLevel}`);
        },
        error: (error: unknown) => {
          this.isLevelUpConfirmOpen.set(false);
          this.toast.error(this.getLevelUpErrorMessage(error));
          this.refresh();
        },
      });
  }

  cancelLevelUp(): void {
    if (!this.levelUpLoading()) {
      this.isLevelUpConfirmOpen.set(false);
    }
  }

  private getLevelUpErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;
      if (typeof message === 'string') return message;
    }
    return 'Не удалось повысить уровень района';
  }
}
