import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { finalize } from 'rxjs';

import type { IUserInventoryItemResponse } from '../../models/shop/shop.interface';
import { CurrentChatUserService } from '../../services/current-chat-user.service';
import { getShopErrorMessage, ShopApiService } from '../../services/backend-services/http/shop-api.service';
import { MessageService } from '../../services/message.service';
import { DefaultButtonComponent } from '../../shared/default-components/default-button/default-button';
import { DefaultCard } from '../../shared/default-components/default-card/default-card';

interface InventoryCategory {
  type: string;
  label: string;
  icon: string;
  itemCount: number;
  quantity: number;
}

const CATEGORY_METADATA: Record<string, { label: string; icon: string }> = {
  food: { label: 'Еда', icon: '🍎' },
};

export function getInventoryTypeLabel(type: string): string {
  return CATEGORY_METADATA[type.toLowerCase()]?.label ?? type;
}

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [DefaultButtonComponent, DefaultCard],
  templateUrl: './inventory-page.html',
  styleUrl: './inventory-page.scss',
})
export class InventoryPage {
  private readonly api = inject(ShopApiService);
  private readonly currentUser = inject(CurrentChatUserService);
  private readonly toast = inject(MessageService);

  readonly selectedType = input<string | null>(null);
  readonly typeSelected = output<string | null>();

  private readonly reloadVersion = signal(0);
  readonly characterId = computed(() => this.currentUser.currentChatUser()?.id ?? null);
  readonly items = signal<IUserInventoryItemResponse[]>([]);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly usingItemId = signal<number | null>(null);

  readonly categories = computed<InventoryCategory[]>(() => {
    const grouped = new Map<string, IUserInventoryItemResponse[]>();
    for (const item of this.items()) {
      const items = grouped.get(item.type) ?? [];
      items.push(item);
      grouped.set(item.type, items);
    }

    return Array.from(grouped, ([type, items]) => {
      const metadata = this.categoryMetadata(type);
      return {
        type,
        label: metadata.label,
        icon: metadata.icon,
        itemCount: items.length,
        quantity: items.reduce((total, item) => total + item.quantity, 0),
      };
    });
  });

  readonly selectedItems = computed(() =>
    this.items().filter((item) => item.type === this.selectedType()),
  );

  constructor() {
    effect((onCleanup) => {
      const characterId = this.characterId();
      this.reloadVersion();
      if (characterId == null) {
        this.items.set([]);
        this.isLoading.set(false);
        return;
      }

      this.loadError.set(null);
      this.isLoading.set(true);
      const subscription = this.api.getInventory(characterId)
        .pipe(finalize(() => {
          if (this.characterId() === characterId) this.isLoading.set(false);
        }))
        .subscribe({
          next: (items) => {
            if (this.characterId() === characterId) this.items.set(items);
          },
          error: (error: unknown) => {
            if (this.characterId() === characterId) {
              this.loadError.set(getShopErrorMessage(error));
            }
          },
        });

      onCleanup(() => subscription.unsubscribe());
    });
  }

  typeLabel(type: string): string {
    return getInventoryTypeLabel(type);
  }

  retryLoad(): void {
    this.reloadVersion.update((version) => version + 1);
  }

  useItem(item: IUserInventoryItemResponse): void {
    const characterId = this.characterId();
    if (characterId == null || this.usingItemId() != null) return;

    this.usingItemId.set(item.catalogItemId);
    this.api.useInventoryItem(characterId, item.catalogItemId)
      .pipe(finalize(() => this.usingItemId.set(null)))
      .subscribe({
        next: (response) => {
          if (this.characterId() !== characterId) return;

          this.items.update((items) => response.remainingQuantity === 0
            ? items.filter((current) => current.catalogItemId !== response.catalogItemId)
            : items.map((current) => current.catalogItemId === response.catalogItemId
              ? { ...current, quantity: response.remainingQuantity }
              : current));
          this.currentUser.updateChatUser({ energy: response.currentEnergy });
          this.toast.success(`Восстановлено ${response.energyRestored} ед. энергии`);
        },
        error: (error: unknown) => {
          if (this.characterId() === characterId) {
            this.toast.error(getShopErrorMessage(error));
          }
        },
      });
  }

  private categoryMetadata(type: string): { label: string; icon: string } {
    return CATEGORY_METADATA[type.toLowerCase()] ?? { label: type, icon: '📦' };
  }
}
