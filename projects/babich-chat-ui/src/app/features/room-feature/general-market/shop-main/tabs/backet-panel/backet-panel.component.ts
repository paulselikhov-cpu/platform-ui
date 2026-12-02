import { Component, computed, effect, inject, input, OnDestroy, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ShopCartService, CartItem } from '../../services/shop-cart.service';
import { ShopProductsService } from '../../services/shop-products.service';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { ShopApiService, getShopErrorMessage } from '../../../../../../services/backend-services/http/shop-api.service';
import { MessageService } from '../../../../../../services/message.service';
import { IShopPurchaseRequest } from '../../../../../../models/shop/shop.interface';
import { PullToRefreshDirective } from '../../../../../../shared/directives/pull-to-refresh.directive';
import { PullToRefreshIndicator } from '../../../../../../shared/components/pull-to-refresh-indicator/pull-to-refresh-indicator';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-backet-panel',
  imports: [
    ConfirmModal,
    CurrencyPipe,
    DefaultButtonComponent,
    PullToRefreshDirective,
    PullToRefreshIndicator,
  ],
  templateUrl: './backet-panel.html',
  styleUrl: './backet-panel.scss',
  standalone: true,
})
export class BacketPanelComponent implements OnDestroy {
  readonly cart = inject(ShopCartService);
  readonly products = inject(ShopProductsService);
  private readonly shopApi = inject(ShopApiService);
  private readonly toast = inject(MessageService);

  readonly roomId = input.required<number>();
  readonly locationId = input.required<number>();
  readonly characterId = input.required<number>();

  readonly items = this.cart.itemsList;
  readonly total = this.cart.total;
  readonly isEmpty = this.cart.isEmpty;
  readonly isConfirmOpen = signal(false);
  readonly isCheckingBalance = signal(false);
  readonly isPaying = signal(false);
  readonly pullRefreshing = signal(false);
  readonly pullDistance = signal(0);
  readonly coinBalance = this.products.balance;
  readonly isInitialLoading = computed(() =>
    this.products.isLoading() && this.products.goods().length === 0 && this.products.balance() === null,
  );
  private pullRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  readonly paymentConfirmConfig = computed<ConfirmModalConfig>(() => ({
    title: 'Оплата покупки',
    message: `Вы уверены, что хотите оплатить покупку на сумму <b>${this.total()} ₽</b>?`,
    confirmText: 'Оплатить',
    cancelText: 'Отмена',
    confirmDanger: false,
  }));

  constructor() {
    effect(() => {
      const id = this.characterId();
      if (id !== null) {
        this.cart.bind(id);
        this.products.load(this.locationId(), id);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.pullRefreshTimer !== null) {
      clearTimeout(this.pullRefreshTimer);
      this.pullRefreshTimer = null;
    }
  }

  /** Найти товар по стабильному коду, включая корзины из прежних сессий. */
  goodById(itemId: CartItem['itemId']) {
    return this.products.findGood(itemId);
  }

  onClear(): void {
    this.cart.clear();
  }

  onPay(): void {
    if (this.isCheckingBalance() || this.isPaying()) return;
    const validationError = this.getCartValidationError();
    if (validationError) {
      this.toast.error(validationError);
      return;
    }

    this.isCheckingBalance.set(true);
    const locationId = this.locationId();
    const characterId = this.characterId();
    this.products.refreshForPayment(locationId, characterId).pipe(
      finalize(() => this.isCheckingBalance.set(false)),
    ).subscribe({
      next: (balance) => {
        if (this.locationId() !== locationId || this.characterId() !== characterId) return;
        const refreshedCartError = this.getCartValidationError(true);
        if (refreshedCartError) {
          this.toast.error(refreshedCartError);
          return;
        }
        if (this.total() > balance) {
          this.toast.error(`Недостаточно монет: нужно ${this.total()}, доступно ${balance}`);
          return;
        }
        this.isConfirmOpen.set(true);
      },
      error: (error: unknown) => {
        if (this.locationId() === locationId && this.characterId() === characterId) {
          this.toast.error(getShopErrorMessage(error));
        }
      },
    });
  }

  onConfirmPay(): void {
    if (this.isPaying() || this.isCheckingBalance()) return;

    const validationError = this.getCartValidationError();
    if (validationError) {
      this.isConfirmOpen.set(false);
      this.toast.error(validationError);
      return;
    }
    if (this.coinBalance() === null) {
      this.isConfirmOpen.set(false);
      this.toast.error('Не удалось получить баланс персонажа');
      return;
    }

    const request: IShopPurchaseRequest = { items: [] };
    for (const item of this.items()) {
      const good = this.goodById(item.itemId);
      if (!good) {
        this.isConfirmOpen.set(false);
        this.toast.error(`Товар «${item.name}» больше не доступен в магазине`);
        return;
      }
      request.items.push({ itemId: good.stockItemId, quantity: item.qty });
    }

    this.isConfirmOpen.set(false);
    this.isPaying.set(true);
    const locationId = this.locationId();
    const characterId = this.characterId();
    this.shopApi.purchase(locationId, characterId, request).pipe(
      finalize(() => this.isPaying.set(false)),
    ).subscribe({
      next: (response) => {
        this.products.applyPurchase(locationId, characterId, response);
        this.cart.clearForCharacter(characterId);
      },
      error: (error: unknown) => {
        if (this.locationId() === locationId && this.characterId() === characterId) {
          this.toast.error(getShopErrorMessage(error));
        }
      },
    });
  }

  onCancelPay(): void {
    this.isConfirmOpen.set(false);
  }

  retryLoad(): void {
    this.products.retry(this.locationId(), this.characterId());
  }

  onPullDistanceChange(distance: number): void {
    this.pullDistance.set(distance);
  }

  onRefreshRequested(): void {
    if (this.products.isLoading() || this.pullRefreshing() || this.isCheckingBalance() || this.isPaying()) return;

    const startedAt = Date.now();
    this.pullRefreshing.set(true);
    this.retryLoad();
    this.finishPullRefresh(startedAt);
  }

  private finishPullRefresh(startedAt: number): void {
    const remaining = Math.max(0, 700 - (Date.now() - startedAt));
    this.pullRefreshTimer = setTimeout(() => {
      this.pullRefreshTimer = null;
      this.pullRefreshing.set(false);
    }, remaining);
  }

  private getCartValidationError(allowDuringRefresh = false): string | null {
    if (!allowDuringRefresh && this.products.isLoading()) return 'Дождитесь загрузки данных магазина';
    if (this.products.error()) return this.products.error();
    if (this.isEmpty()) return 'Корзина пуста';

    for (const item of this.items()) {
      const good = this.goodById(item.itemId);
      if (!good) return `Товар «${item.name}» больше не доступен в магазине`;
      if (!Number.isInteger(item.qty) || item.qty <= 0) {
        return `Некорректное количество товара «${item.name}»`;
      }
      if (item.qty > good.stock) {
        return `Недостаточно товара «${good.name}» на складе: доступно ${good.stock}`;
      }
    }

    return null;
  }
}
