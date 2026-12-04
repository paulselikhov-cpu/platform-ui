import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LocationService } from '../../../services/backend-services/http/location.service';
import { MessageService } from '../../../services/message.service';
import { MobileTabBarActionService } from '../mobile/mobile-tab-bar/mobile-tab-bar-action.service';
import type { DTCellChange } from '../../default-components/default-table/default-table.component';
import { DistrictAdminTable } from '../district-admin-table/district-admin-table';
import type { IDistrictLocationAdmin } from '../../../models/location/district-location-admin.interface';
import { locationTableColumns } from './district-locations-table.const';

type EditableLocationValues = Pick<IDistrictLocationAdmin, 'xpLocation' | 'walletBalance'>;

@Component({
  selector: 'app-district-locations-table',
  standalone: true,
  templateUrl: './district-locations-table.html',
  styleUrl: './district-locations-table.scss',
  imports: [DistrictAdminTable],
})
export class DistrictLocationsTable {
  readonly districtId = input.required<number>();

  private readonly locationService = inject(LocationService);
  private readonly messageService = inject(MessageService);
  private readonly mobileTabBarAction = inject(MobileTabBarActionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly locations = signal<IDistrictLocationAdmin[]>([]);
  readonly query = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly columns = locationTableColumns;

  private readonly originals = signal(new Map<number, EditableLocationValues>());
  private loadedDistrict: number | null = null;

  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const locations = this.locations();
    if (!query) return locations;
    return locations.filter((location) =>
      location.name.toLowerCase().includes(query) ||
      location.code.toLowerCase().includes(query),
    );
  });

  readonly changedLocations = computed(() =>
    this.locations().filter((location) => {
      const original = this.originals().get(location.id);
      return original != null && (
        original.xpLocation !== location.xpLocation ||
        original.walletBalance !== location.walletBalance
      );
    }),
  );
  readonly hasChanges = computed(() => this.changedLocations().length > 0);

  constructor() {
    effect(() => {
      if (!this.hasChanges()) {
        this.mobileTabBarAction.clearAction();
        return;
      }

      this.mobileTabBarAction.setAction({
        label: 'Сохранить',
        disabled: this.saving(),
        execute: () => this.save(),
      });
    });
    this.destroyRef.onDestroy(() => this.mobileTabBarAction.clearAction());

    effect(() => {
      const districtId = this.districtId();
      if (districtId !== this.loadedDistrict) {
        this.loadedDistrict = districtId;
        this.load();
      }
    });
  }

  load(): void {
    this.loading.set(true);
    this.locationService.getDistrictLocations(this.districtId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (locations) => {
          this.locations.set(locations);
          this.originals.set(new Map(locations.map((location) => [
            location.id,
            {
              xpLocation: location.xpLocation,
              walletBalance: location.walletBalance,
            },
          ])));
          this.loading.set(false);
        },
        error: (error) => {
          this.loading.set(false);
          this.messageService.error(
            error?.error?.message ?? 'Не удалось загрузить локации района',
          );
        },
      });
  }

  onCellChange(change: DTCellChange): void {
    if (change.key !== 'xpLocation' && change.key !== 'walletBalance') return;
    const locationId = change.item['id'];
    const value = typeof change.value === 'number'
      ? change.value
      : change.value.trim() === ''
        ? Number.NaN
        : Number(change.value);

    if (
      typeof locationId !== 'number' ||
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      this.messageService.error(
        change.key === 'walletBalance'
          ? 'Баланс должен быть целым неотрицательным числом'
          : 'XP должно быть целым неотрицательным числом',
      );
      return;
    }

    this.locations.update((locations) =>
      locations.map((location) =>
        location.id === locationId ? { ...location, [change.key]: value } : location,
      ),
    );
  }

  save(): void {
    const changed = this.changedLocations();
    if (changed.length === 0) return;

    this.saving.set(true);
    this.saveNext(changed, 0);
  }

  private saveNext(locations: IDistrictLocationAdmin[], index: number): void {
    if (index >= locations.length) {
      this.saving.set(false);
      this.messageService.success('Изменения локаций сохранены');
      this.load();
      return;
    }

    const location = locations[index];
    const original = this.originals().get(location.id);
    if (original?.xpLocation !== location.xpLocation) {
      this.locationService.updateDistrictLocationXp(
        this.districtId(),
        location.id,
        location.xpLocation,
      )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (saved) => {
            this.locations.update((current) =>
              current.map((item) => item.id === saved.id
                ? {
                    ...item,
                    xpLocation: saved.xpLocation,
                    locationLevel: saved.locationLevel,
                    xpThreshold: saved.xpThreshold,
                  }
                : item),
            );
            this.originals.update((current) => {
              const previous = current.get(saved.id);
              if (!previous) return current;
              return new Map(current).set(saved.id, {
                ...previous,
                xpLocation: saved.xpLocation,
              });
            });
            this.saveBalance(location, locations, index);
          },
          error: (error) => {
            this.saving.set(false);
            this.messageService.error(
              error?.error?.message ?? 'Не удалось сохранить XP локации',
            );
          },
        });
      return;
    }

    this.saveBalance(location, locations, index);
  }

  private saveBalance(
    location: IDistrictLocationAdmin,
    locations: IDistrictLocationAdmin[],
    index: number,
  ): void {
    const original = this.originals().get(location.id);
    if (original?.walletBalance === location.walletBalance) {
      this.saveNext(locations, index + 1);
      return;
    }

    this.locationService.updateDistrictLocationWalletBalance(
      this.districtId(),
      location.id,
      location.walletBalance,
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.locations.update((current) =>
            current.map((item) => item.id === saved.id
              ? { ...item, walletBalance: saved.walletBalance }
              : item),
          );
          this.originals.update((current) => {
            const previous = current.get(saved.id);
            if (!previous) return current;
            return new Map(current).set(saved.id, {
              ...previous,
              walletBalance: saved.walletBalance,
            });
          });
          this.saveNext(locations, index + 1);
        },
        error: (error) => {
          this.saving.set(false);
          this.messageService.error(
            error?.error?.message ?? 'Не удалось сохранить баланс локации',
          );
        },
      });
  }
}
