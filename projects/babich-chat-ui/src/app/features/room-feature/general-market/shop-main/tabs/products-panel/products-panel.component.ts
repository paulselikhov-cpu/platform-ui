import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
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
export class ShopProductsPanelComponent implements AfterViewInit, OnDestroy {
  readonly products = inject(ShopProductsService);
  readonly cart = inject(ShopCartService);

  private readonly productsHeader = viewChild.required<ElementRef<HTMLElement>>('productsHeader');
  private readonly productsFilter = viewChild.required<ElementRef<HTMLElement>>('productsFilter');

  readonly roomId = input.required<number>();
  readonly locationId = input.required<number>();
  readonly characterId = input.required<number>();

  readonly useCompactFilter = signal(false);
  readonly goods = this.products.filteredGoods;
  readonly foodTypes = this.products.foodTypes;
  readonly foodTypeLabels = FOOD_TYPE_LABELS;
  readonly selectedFoodType = this.products.selectedFoodTypeSignal;
  readonly pullDistance = signal(0);
  readonly pullRefreshing = signal(false);
  readonly isInitialLoading = computed(() =>
    this.products.isLoading() && this.products.goods().length === 0,
  );
  private filterResizeObserver: ResizeObserver | null = null;
  private pullRefreshTimer: ReturnType<typeof setTimeout> | null = null;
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

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined') return;

    this.filterResizeObserver = new ResizeObserver(() => this.updateFilterLayout());
    this.filterResizeObserver.observe(this.productsHeader().nativeElement);
    this.filterResizeObserver.observe(this.productsFilter().nativeElement);
  }

  ngOnDestroy(): void {
    this.filterResizeObserver?.disconnect();
    if (this.pullRefreshTimer !== null) {
      clearTimeout(this.pullRefreshTimer);
      this.pullRefreshTimer = null;
    }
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
    if (this.products.isLoading() || this.pullRefreshing()) return;

    const startedAt = Date.now();
    this.pullRefreshing.set(true);
    this.reload();
    this.finishPullRefresh(startedAt);
  }

  private finishPullRefresh(startedAt: number): void {
    const remaining = Math.max(0, 700 - (Date.now() - startedAt));
    this.pullRefreshTimer = setTimeout(() => {
      this.pullRefreshTimer = null;
      this.pullRefreshing.set(false);
    }, remaining);
  }

  private updateFilterLayout(): void {
    const header = this.productsHeader().nativeElement;
    const filter = this.productsFilter().nativeElement;
    if (filter.getClientRects().length === 0) return;

    if (this.useCompactFilter()) {
      const flowChildren = Array.from(header.children)
        .filter((child) => child !== filter && child.getClientRects().length > 0);
      const fixedWidth = flowChildren
        .filter((child) => !child.matches('.products-mobile-filter'))
        .reduce((width, child) => width + child.getBoundingClientRect().width, 0);
      const gap = Number.parseFloat(getComputedStyle(header).columnGap) || 0;
      const gapCount = Math.max(flowChildren.length - 1, 0);
      const availableWidth = header.clientWidth - fixedWidth - gap * gapCount;
      const requiredWidth = filter.getBoundingClientRect().width;

      if (availableWidth >= requiredWidth + 1) this.useCompactFilter.set(false);
      return;
    }

    const tabs = filter.querySelectorAll<HTMLElement>('[role="tab"]');
    const firstTabTop = tabs[0]?.getBoundingClientRect().top;
    const firstTabHeight = tabs[0]?.getBoundingClientRect().height;
    if (firstTabTop === undefined || firstTabHeight === undefined) return;

    const wraps = Array.from(tabs).some((tab) => {
      const bounds = tab.getBoundingClientRect();
      return bounds.top > firstTabTop + 1 || bounds.height > firstTabHeight + 1;
    });
    if (wraps) this.useCompactFilter.set(true);
  }
}
