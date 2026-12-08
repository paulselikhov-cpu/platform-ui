import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { LocationFeature } from '../../../location-feature.interface';
import { WarehouseLocationFeature } from '../../warehouse.feature';
import { CurrentChatUserService } from '../../../../../services/current-chat-user.service';
import { DistrictSystemLocationService } from '../../../../../services/backend-services/http/district-system-location.service';
import { ShopApiService, getShopErrorMessage } from '../../../../../services/backend-services/http/shop-api.service';
import { MessageService } from '../../../../../services/message.service';
import {
  DistrictSystemLocationOverview,
  SystemLocationDirectorCandidate,
  DistrictSystemLocationStatus,
} from '../../../../../models/district/district-system-location.interface';
import { SystemLocationCode } from '../../../../../models/location/location-type.enum';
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
  readonly overview = signal<DistrictSystemLocationOverview | null>(null);
  readonly products = signal<WarehouseProduct[]>([]);
  readonly directorCandidates = signal<SystemLocationDirectorCandidate[]>([]);
  readonly directorSearch = signal('');
  readonly selectedDirectorId = signal<number | null>(null);
  readonly loading = signal(true);
  readonly assigning = signal(false);
  readonly searchingCandidates = signal(false);

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly districtSystemLocations = inject(DistrictSystemLocationService);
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
  readonly warehouseStatus = computed(() => this.locationStatus(SystemLocationCode.WAREHOUSE));
  private readonly visibleDirectorCandidates = computed(() => {
    const candidates = this.directorCandidates();
    const warehouse = this.warehouseStatus();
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
    const warehouse = this.warehouseStatus();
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
      this.districtSystemLocations.getOverview(actor.districtId).subscribe({
        next: (overview) => {
          this.overview.set(overview);
          this.selectedDirectorId.set(this.locationStatus(SystemLocationCode.WAREHOUSE)?.ownerId ?? null);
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
    this.districtSystemLocations.getDirectorCandidates(
      actor.districtId, SystemLocationCode.WAREHOUSE, this.directorSearch()).subscribe({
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
    this.districtSystemLocations.assignDirector(
      actor.districtId, SystemLocationCode.WAREHOUSE, selectedId).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.selectedDirectorId.set(this.locationStatus(SystemLocationCode.WAREHOUSE)?.ownerId ?? null);
        this.assigning.set(false);
        this.toast.success('Директор склада назначен');
      },
      error: (error: unknown) => {
        this.assigning.set(false);
        this.toast.error(getShopErrorMessage(error));
      },
    });
  }

  private locationStatus(code: SystemLocationCode): DistrictSystemLocationStatus | null {
    return this.overview()?.locations.find((location) => location.code === code) ?? null;
  }
}
