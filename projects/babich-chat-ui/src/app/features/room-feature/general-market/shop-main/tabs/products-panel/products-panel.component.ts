import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { ShopCartService } from '../../services/shop-cart.service';
import { FoodType, ShopGood, FOOD_TYPE_LABELS } from '../../shop.models';
import { ShopProductCardComponent } from './product-card/product-card.component';
import { ShopProductsService } from '../../services/shop-products.service';
import { DefaultTabsSet, DefaultTabOption } from '../../../../../../shared/default-components/default-tabs-set/default-tabs-set';
import { DefaultSelect, DefaultSelectOption } from '../../../../../../shared/default-components/default-select/default-select';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { PullToRefreshDirective } from '../../../../../../shared/directives/pull-to-refresh.directive';
import { PullToRefreshIndicator } from '../../../../../../shared/components/pull-to-refresh-indicator/pull-to-refresh-indicator';

@Component({
  selector: 'app-shop-products-panel',
  imports: [
    ShopProductCardComponent,
    DefaultTabsSet,
    DefaultSelect,
    DefaultButtonComponent,
    PullToRefreshDirective,
    PullToRefreshIndicator,
  ],
  templateUrl: './products-panel.html',
  styleUrl: './products-panel.scss',
  standalone: true,
})
export class ShopProductsPanelComponent {
  readonly products = inject(ShopProductsService);
  readonly cart = inject(ShopCartService);

  readonly roomId = input.required<number>();
  readonly locationId = input.required<number>();
  readonly characterId = input.required<number>();

  readonly goods = this.products.filteredGoods;
  readonly foodTypes = this.products.foodTypes;
  readonly foodTypeLabels = FOOD_TYPE_LABELS;
  readonly selectedFoodType = this.products.selectedFoodTypeSignal;
  readonly pullDistance = signal(0);
  readonly foodTypeOptions = computed<DefaultSelectOption[]>(() => [
    ...this.foodTypes.map((type) => ({ value: type, label: this.foodTypeLabels[type] })),
    { value: 'all', label: 'Все' },
  ]);
  readonly foodTypeTabs = computed<DefaultTabOption[]>(() =>
    this.foodTypeOptions().map((option) => ({ id: String(option.value), label: option.label })),
  );

  constructor() {
    effect(() => {
      const id = this.characterId();
      if (id !== null) {
        this.cart.bind(id);
        this.products.load(this.locationId(), id);
      }
    });
  }

  onFilter(type: string): void {
    if (type === 'all') {
      this.products.setFoodType(type);
    } else if ((this.foodTypes as readonly string[]).includes(type)) {
      this.products.setFoodType(type as FoodType);
    }
  }

  onAddToCart(good: ShopGood): void {
    this.cart.add({
      itemId: good.itemId,
      name: good.name,
      price: good.price,
      qty: 1,
      image: good.image,
      energy: good.energy,
    });
  }

  onRemoveFromCart(good: ShopGood): void {
    this.cart.remove(good.itemId);
  }

  reload(): void {
    this.products.retry(this.locationId(), this.characterId());
  }

  onPullDistanceChange(distance: number): void {
    this.pullDistance.set(distance);
  }

  onRefreshRequested(): void {
    if (!this.products.isLoading()) this.reload();
  }
}
