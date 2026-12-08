import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { LocationFeature } from '../../../location-feature.interface';
import { WarehouseLocationFeature } from '../../warehouse.feature';
import { CurrentChatUserService } from '../../../../../services/current-chat-user.service';
import { DistrictFacilityService } from '../../../../../services/backend-services/http/district-facility.service';
import { ShopApiService, getShopErrorMessage } from '../../../../../services/backend-services/http/shop-api.service';
import { MessageService } from '../../../../../services/message.service';
import {
  DistrictExpansionOverview,
  ShopDirectorCandidate,
} from '../../../../../models/district/district-facility.interface';
import { WarehouseProduct } from '../../../../../models/shop/warehouse.interface';
import { DefaultButtonComponent } from '../../../../../shared/default-components/default-button/default-button';
import { DefaultCard } from '../../../../../shared/default-components/default-card/default-card';
import { DefaultList } from '../../../../../shared/default-components/default-list/default-list';
import { DefaultGhostButton } from '../../../../../shared/default-components/default-ghost-button/default-ghost-button';
import { DefaultSelect, DefaultSelectOption } from '../../../../../shared/default-components/default-select/default-select';
import { DefaultInput } from '../../../../../shared/default-components/default-input/default-input.component';
import type { ManagementPanel } from '../../../../../shared/components/management-panel/management-panel.interface';
import { ManagementPanelFrame } from '../../../../../shared/components/management-panel/management-panel';

type WarehouseManagementPage = 'main' | 'director' | 'catalog';

@Component({
  selector: 'app-warehouse-management-view',
  imports: [DefaultButtonComponent, DefaultCard, DefaultList, DefaultGhostButton, DefaultSelect, DefaultInput, ManagementPanelFrame],
  templateUrl: './warehouse-management.view.html',
  styleUrl: './warehouse-management.view.scss',
})
export class WarehouseManagementView implements ManagementPanel {
  readonly feature = input.required<LocationFeature>();
  readonly warehouseFeature = computed(() => this.feature() as WarehouseLocationFeature);
  readonly title = 'Управление складом';
  readonly totalSteps = 2;
  readonly page = signal<WarehouseManagementPage>('main');
  readonly overview = signal<DistrictExpansionOverview | null>(null);
  readonly products = signal<WarehouseProduct[]>([]);
  readonly directorCandidates = signal<ShopDirectorCandidate[]>([]);
  readonly directorSearch = signal('');
  readonly selectedDirectorId = signal<number | null>(null);
  readonly loading = signal(true);
  readonly assigning = signal(false);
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
    const warehouse = this.overview()?.warehouse;
    if (warehouse?.ownerId == null || candidates.some((item) => item.characterId === warehouse.ownerId)) {
      return candidates;
    }
    return [...candidates, {
      characterId: warehouse.ownerId,
      characterName: warehouse.ownerName ?? `Персонаж #${warehouse.ownerId}`,
    }];
  });
  readonly canManage = computed(() => {
    const actor = this.currentUser.currentChatUser();
    const warehouse = this.overview()?.warehouse;
    return !!actor && !!warehouse && (
      actor.civicRole === 'MAYOR' || warehouse.ownerId === actor.id
    );
  });

  constructor() {
    effect(() => {
      const actor = this.currentUser.currentChatUser();
      const locationId = this.warehouseFeature().locationId;
      if (!actor) return;

      this.loading.set(true);
      this.facilities.getOverview(actor.districtId).subscribe({
        next: (overview) => {
          this.overview.set(overview);
          this.selectedDirectorId.set(overview.warehouse.ownerId);
          if (this.canManage()) this.searchDirectors();
          this.shopApi.getWarehouseCatalog(locationId, actor.id).subscribe({
            next: (products) => {
              this.products.set(products);
              this.loading.set(false);
            },
            error: (error: unknown) => {
              this.loading.set(false);
              this.toast.error(getShopErrorMessage(error));
            },
          });
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.toast.error(getShopErrorMessage(error));
        },
      });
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

  openCatalog(): void {
    this.page.set('catalog');
  }

  backToMain(): void {
    this.page.set('main');
  }

  searchDirectors(): void {
    const actor = this.currentUser.currentChatUser();
    if (!actor || !this.canManage() || this.searchingCandidates()) return;

    this.searchingCandidates.set(true);
    this.facilities.getDirectorCandidates(actor.districtId, 'WAREHOUSE', this.directorSearch()).subscribe({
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
    this.facilities.assignDirector(actor.districtId, 'WAREHOUSE', selectedId).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.selectedDirectorId.set(overview.warehouse.ownerId);
        this.assigning.set(false);
        this.toast.success('Директор склада назначен');
      },
      error: (error: unknown) => {
        this.assigning.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }
}
