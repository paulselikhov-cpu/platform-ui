import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, interval, switchMap } from 'rxjs';
import { MayorEngineOverview } from '../../../../../../models/district/mayor-engine.interface';
import { CivicRole } from '../../../../../../models/chatUser/chatUser.interface';
import { CurrentChatUserService } from '../../../../../../services/current-chat-user.service';
import { MayorEngineService } from '../../../../../../services/backend-services/http/mayor-engine.service';
import { DistrictNewsService } from '../../../../../../services/backend-services/http/district-news.service';
import { DistrictSystemLocationService } from '../../../../../../services/backend-services/http/district-system-location.service';
import { DistrictService } from '../../../../../../services/backend-services/http/district.service';
import {
  DistrictSystemLocationOverview,
  DistrictSystemLocationStatus,
} from '../../../../../../models/district/district-system-location.interface';
import { SystemLocationCode } from '../../../../../../models/location/location-type.enum';
import { MessageService } from '../../../../../../services/message.service';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { DefaultCard } from '../../../../../../shared/default-components/default-card/default-card';
import { DefaultList } from '../../../../../../shared/default-components/default-list/default-list';
import { DefaultGhostButton } from '../../../../../../shared/default-components/default-ghost-button/default-ghost-button';
import { DefaultMessageForm } from '../../../../../../shared/default-components/default-message-form/default-message-form';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import type { ManagementPanel } from '../../../../../../shared/components/management-panel/management-panel.interface';
import { ManagementPanelFrame } from '../../../../../../shared/components/management-panel/management-panel';

type ManagementPage = 'main' | 'taxes' | 'expansion';

@Component({
  selector: 'app-mayor-admin-menu',
  imports: [DatePipe, DefaultButtonComponent, DefaultCard, DefaultList, DefaultGhostButton, DefaultMessageForm, ConfirmModal, ManagementPanelFrame],
  templateUrl: './mayor-admin-menu.html',
  styleUrl: './mayor-admin-menu.scss',
})
export class MayorAdminMenu implements ManagementPanel {
  readonly title = 'Управление районом';
  readonly totalSteps = 2;
  readonly page = signal<ManagementPage>('main');
  readonly overview = signal<MayorEngineOverview | null>(null);
  readonly loading = signal(true);
  readonly pendingAction = signal<'taxes' | 'news' | 'bread' | 'systemLocation' | null>(null);
  readonly showNewsForm = signal(false);
  readonly expansion = signal<DistrictSystemLocationOverview | null>(null);
  readonly expansionLoading = signal(false);
  readonly openingConfirmation = signal<SystemLocationCode | null>(null);
  readonly now = signal(Date.now());

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly mayorEngine = inject(MayorEngineService);
  private readonly districtNews = inject(DistrictNewsService);
  private readonly districtSystemLocations = inject(DistrictSystemLocationService);
  private readonly districtService = inject(DistrictService);
  private readonly toast = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overviewRequests = new Subject<number>();

  readonly isMayor = computed(() =>
    this.currentUser.currentChatUser()?.civicRole === CivicRole.MAYOR
  );
  get activeStep(): number {
    return this.page() === 'main' ? 1 : 2;
  }

  readonly canCollectTaxes = computed(() => {
    const data = this.overview();
    return !!data?.shopOpen
      && data.shopTaxPercent > 0
      && this.isActionAvailable(data.taxCollectionAvailableAt);
  });
  readonly canPublishNews = computed(() => this.isActionAvailable(
    this.overview()?.newsPublicationAvailableAt,
  ));
  readonly canDistributeBread = computed(() => this.isActionAvailable(
    this.overview()?.breadDistributionAvailableAt,
  ));
  readonly openingConfirmConfig = computed<ConfirmModalConfig>(() => {
    const locationCode = this.openingConfirmation();
    const location = locationCode ? this.locationStatus(locationCode) : null;
    const name = location?.name ?? 'системную локацию';
    const cost = location?.openingCost ?? 0;
    return {
      icon: '🏙️',
      title: `Открыть ${name.toLowerCase()}?`,
      message: `Из казны мэрии будет списано <b>${cost} монет</b>.`,
      confirmText: 'Открыть',
      cancelText: 'Отмена',
      confirmDanger: false,
    };
  });

  constructor() {
    this.overviewRequests.pipe(
      switchMap((districtId) => {
        this.loading.set(true);
        return this.mayorEngine.getOverview(districtId).pipe(
          catchError((error: HttpErrorResponse) => {
            this.loading.set(false);
            this.pendingAction.set(null);
            this.toast.error(this.getErrorMessage(error, 'Не удалось загрузить панель мэра'));
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((overview) => {
      this.overview.set(overview);
      this.loading.set(false);
      this.pendingAction.set(null);
    });

    effect(() => {
      const actor = this.currentUser.currentChatUser();
      this.overview.set(null);
      if (actor?.civicRole === CivicRole.MAYOR) {
        this.overviewRequests.next(actor.districtId);
      } else {
        this.loading.set(false);
      }
    });

    interval(1_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.now.set(Date.now()));
  }

  collectTaxes(): void {
    const districtId = this.overview()?.districtId;
    if (!districtId || !this.canCollectTaxes() || this.pendingAction()) return;

    this.pendingAction.set('taxes');
    this.mayorEngine.collectTaxes(districtId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.pendingAction.set(null);
        this.toast.success(
          `Собрано ${overview.shopTaxPercent}% кассы магазина. Район получил +3 XP и до +2% активности`,
        );
      },
      error: (error: unknown) => {
        this.pendingAction.set(null);
        this.toast.error(this.getErrorMessage(error, 'Не удалось выполнить поручение'));
        this.refreshOverview();
      },
    });
  }

  openTaxes(): void {
    this.page.set('taxes');
  }

  distributeBread(): void {
    const data = this.overview();
    if (!data || !this.canDistributeBread() || this.pendingAction()) return;

    this.pendingAction.set('bread');
    this.mayorEngine.distributeBread(data.districtId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.pendingAction.set(null);
        this.toast.success(
          `Жители получили по ${overview.breadRewardQuantity} буханок. Район получил +${overview.breadRewardXp} XP и до +${overview.breadRewardActivityPercent}% активности`,
        );
      },
      error: (error: unknown) => {
        this.pendingAction.set(null);
        this.toast.error(this.getErrorMessage(error, 'Не удалось выдать хлеб жителям'));
        this.refreshOverview();
      },
    });
  }

  openExpansion(): void {
    this.page.set('expansion');
    if (this.expansion()) return;
    const districtId = this.overview()?.districtId;
    if (!districtId) return;

    this.expansionLoading.set(true);
    this.districtSystemLocations.getOverview(districtId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (overview) => {
        this.expansion.set(overview);
        this.expansionLoading.set(false);
      },
      error: (error: unknown) => {
        this.expansionLoading.set(false);
        this.toast.error(this.getErrorMessage(error, 'Не удалось загрузить расширение района'));
      },
    });
  }

  backToMain(): void {
    this.page.set('main');
  }

  locationStatus(code: SystemLocationCode): DistrictSystemLocationStatus | null {
    return this.expansion()?.locations.find((location) => location.code === code) ?? null;
  }

  requestLocationOpening(code: SystemLocationCode): void {
    const status = this.locationStatus(code);
    if (status?.availableToOpen && !this.pendingAction()) {
      this.openingConfirmation.set(code);
    }
  }

  confirmLocationOpening(): void {
    const locationCode = this.openingConfirmation();
    const districtId = this.expansion()?.districtId;
    if (!locationCode || !districtId || this.pendingAction()) return;

    this.pendingAction.set('systemLocation');
    this.districtSystemLocations.open(districtId, locationCode).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (overview) => {
        this.expansion.set(overview);
        this.openingConfirmation.set(null);
        this.pendingAction.set(null);
        const openedLocation = overview.locations.find((location) => location.code === locationCode);
        this.toast.success(`${openedLocation?.name ?? 'Системная локация'} открыта`);
        this.refreshOverview();
        this.districtService.getAllDistricts().subscribe({
          error: () => this.toast.error('Локация открыта, но список системных локаций не обновился'),
        });
      },
      error: (error: unknown) => {
        this.pendingAction.set(null);
        this.openingConfirmation.set(null);
        this.toast.error(this.getErrorMessage(error, 'Не удалось открыть системную локацию'));
        this.districtSystemLocations.getOverview(districtId).subscribe({
          next: (overview) => this.expansion.set(overview),
          error: () => this.toast.error('Не удалось обновить доступность системных локаций'),
        });
      },
    });
  }

  cancelLocationOpening(): void {
    if (!this.pendingAction()) this.openingConfirmation.set(null);
  }

  openNewsForm(): void {
    if (this.canPublishNews() && !this.pendingAction()) {
      this.showNewsForm.set(true);
    }
  }

  cancelNewsForm(): void {
    if (!this.pendingAction()) {
      this.showNewsForm.set(false);
    }
  }

  publishNews(content: string): void {
    const districtId = this.overview()?.districtId;
    if (!districtId || !this.canPublishNews() || this.pendingAction()) return;

    this.pendingAction.set('news');
    this.districtNews.publish(districtId, content).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.showNewsForm.set(false);
        this.toast.success('Новость опубликована');
        this.refreshOverview();
      },
      error: (error: unknown) => {
        this.pendingAction.set(null);
        this.toast.error(this.getErrorMessage(error, 'Не удалось опубликовать новость'));
        this.refreshOverview();
      },
    });
  }

  refreshOverview(): void {
    const districtId = this.overview()?.districtId
      ?? this.currentUser.currentChatUser()?.districtId;
    if (districtId && this.isMayor()) this.overviewRequests.next(districtId);
  }

  private isActionAvailable(availableAt: string | null | undefined): boolean {
    return !availableAt || Date.parse(availableAt) <= this.now();
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;
      if (typeof message === 'string') return message;
    }
    return fallback;
  }
}
