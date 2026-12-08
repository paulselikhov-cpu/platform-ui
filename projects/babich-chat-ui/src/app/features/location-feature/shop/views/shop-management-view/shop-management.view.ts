import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { LocationFeature } from '../../../location-feature.interface';
import { ShopLocationFeature } from '../../shop.feature';
import { CurrentChatUserService } from '../../../../../services/current-chat-user.service';
import { DistrictFacilityService } from '../../../../../services/backend-services/http/district-facility.service';
import { ShopApiService, getShopErrorMessage } from '../../../../../services/backend-services/http/shop-api.service';
import { MessageService } from '../../../../../services/message.service';
import {
  DistrictExpansionOverview,
  ShopDirectorCandidate,
} from '../../../../../models/district/district-facility.interface';
import { WarehouseRestockQuote } from '../../../../../models/shop/warehouse.interface';
import { DefaultButtonComponent } from '../../../../../shared/default-components/default-button/default-button';
import { DefaultCard } from '../../../../../shared/default-components/default-card/default-card';
import { DefaultList } from '../../../../../shared/default-components/default-list/default-list';
import { DefaultGhostButton } from '../../../../../shared/default-components/default-ghost-button/default-ghost-button';
import { DefaultSelect, DefaultSelectOption } from '../../../../../shared/default-components/default-select/default-select';
import { DefaultInput } from '../../../../../shared/default-components/default-input/default-input.component';
import type { ManagementPanel } from '../../../../../shared/components/management-panel/management-panel.interface';
import { ManagementPanelFrame } from '../../../../../shared/components/management-panel/management-panel';

type ShopManagementPage = 'main' | 'director' | 'restock';

@Component({
  selector: 'app-shop-management-view',
  imports: [DefaultButtonComponent, DefaultCard, DefaultList, DefaultGhostButton, DefaultSelect, DefaultInput, ManagementPanelFrame],
  templateUrl: './shop-management.view.html',
  styleUrl: './shop-management.view.scss',
})
export class ShopManagementView implements ManagementPanel {
  readonly feature = input.required<LocationFeature>();
  readonly shopFeature = computed(() => this.feature() as ShopLocationFeature);
  readonly title = 'Управление магазином';
  readonly totalSteps = 2;
  readonly page = signal<ShopManagementPage>('main');
  readonly overview = signal<DistrictExpansionOverview | null>(null);
  readonly quote = signal<WarehouseRestockQuote | null>(null);
  readonly directorCandidates = signal<ShopDirectorCandidate[]>([]);
  readonly directorSearch = signal('');
  readonly selectedDirectorId = signal<number | null>(null);
  readonly loading = signal(true);
  readonly assigning = signal(false);
  readonly restocking = signal(false);
  readonly searchingCandidates = signal(false);

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly facilities = inject(DistrictFacilityService);
  private readonly shopApi = inject(ShopApiService);
  private readonly toast = inject(MessageService);

  get activeStep(): number {
    return this.page() === 'main' ? 1 : 2;
  }

  readonly directorOptions = computed<DefaultSelectOption[]>(() => [
    { value: 0, label: 'Выберите директора' },
    ...this.visibleDirectorCandidates().map((candidate) => ({
      value: candidate.characterId,
      label: candidate.characterName,
    })),
  ]);
  private readonly visibleDirectorCandidates = computed(() => {
    const candidates = this.directorCandidates();
    const shop = this.overview()?.shop;
    if (shop?.ownerId == null || candidates.some((item) => item.characterId === shop.ownerId)) {
      return candidates;
    }
    return [...candidates, {
      characterId: shop.ownerId,
      characterName: shop.ownerName ?? `Персонаж #${shop.ownerId}`,
    }];
  });
  readonly canManage = computed(() => {
    const actor = this.currentUser.currentChatUser();
    const shop = this.overview()?.shop;
    return !!actor && !!shop && (
      actor.civicRole === 'MAYOR' || shop.ownerId === actor.id
    );
  });
  readonly canRestock = computed(() => {
    const actor = this.currentUser.currentChatUser();
    const shop = this.overview()?.shop;
    return !!actor && !!shop && (
      actor.civicRole === 'MAYOR'
      || shop.ownerId === actor.id
    );
  });

  constructor() {
    effect(() => {
      const actor = this.currentUser.currentChatUser();
      const locationId = this.shopFeature().locationId;
      if (!actor) return;
      this.load(actor.districtId, locationId, actor.id);
    });
  }

  onDirectorChange(value: string | number): void {
    this.selectedDirectorId.set(Number(value) || null);
  }

  onDirectorSearchChange(value: string | number): void {
    this.directorSearch.set(String(value));
  }

  openDirector(): void {
    this.page.set('director');
  }

  openRestock(): void {
    this.page.set('restock');
  }

  backToMain(): void {
    this.page.set('main');
  }

  searchDirectors(): void {
    const actor = this.currentUser.currentChatUser();
    if (!actor || !this.canManage() || this.searchingCandidates()) return;

    this.searchingCandidates.set(true);
    this.facilities.getDirectorCandidates(actor.districtId, 'SHOP', this.directorSearch()).subscribe({
      next: (candidates) => {
        this.directorCandidates.set(candidates);
        this.searchingCandidates.set(false);
      },
      error: (error: unknown) => {
        this.searchingCandidates.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }

  assignDirector(): void {
    const actor = this.currentUser.currentChatUser();
    const selectedId = this.selectedDirectorId();
    if (!actor || !selectedId || !this.canManage() || this.assigning()) return;

    this.assigning.set(true);
    this.facilities.assignDirector(actor.districtId, 'SHOP', selectedId).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.selectedDirectorId.set(overview.shop.ownerId);
        this.assigning.set(false);
        this.toast.success('Директор магазина назначен');
      },
      error: (error: unknown) => {
        this.assigning.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }

  restock(): void {
    const actor = this.currentUser.currentChatUser();
    if (!actor || !this.canRestock() || this.restocking()) return;

    this.restocking.set(true);
    this.shopApi.restockFromWarehouse(this.shopFeature().locationId, actor.id).subscribe({
      next: (quote) => {
        this.quote.set(quote);
        this.restocking.set(false);
        this.toast.success(`Магазин пополнен на ${quote.batchSize} единиц каждого товара`);
      },
      error: (error: unknown) => {
        this.restocking.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }

  private load(districtId: number, locationId: number, characterId: number): void {
    this.loading.set(true);
    this.facilities.getOverview(districtId).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.selectedDirectorId.set(overview.shop.ownerId);
        this.loading.set(false);
        if (this.canManage()) this.searchDirectors();
        if (overview.warehouse.isActive) {
          this.loadQuote(locationId, characterId);
        } else {
          this.quote.set(null);
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }

  private loadQuote(locationId: number, characterId: number): void {
    this.shopApi.getWarehouseRestockQuote(locationId, characterId).subscribe({
      next: (quote) => this.quote.set(quote),
      error: (error: unknown) => this.toast.error(getShopErrorMessage(error)),
    });
  }
}
