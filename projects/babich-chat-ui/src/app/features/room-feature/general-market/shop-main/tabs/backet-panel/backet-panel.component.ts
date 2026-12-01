import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ShopCartService, CartItem } from '../../services/shop-cart.service';
import { ShopProductsService } from '../../services/shop-products.service';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { ShopApiService, getShopErrorMessage } from '../../../../../../services/backend-services/http/shop-api.service';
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
export class BacketPanelComponent {
  readonly cart = inject(ShopCartService);
  readonly products = inject(ShopProductsService);
  private readonly shopApi = inject(ShopApiService);

  readonly roomId = input.required<number>();
  readonly locationId = input.required<number>();
  readonly characterId = input.required<number>();

  readonly items = this.cart.itemsList;
  readonly total = this.cart.total;
  readonly isEmpty = this.cart.isEmpty;
  readonly isConfirmOpen = signal(false);
  readonly isCheckingBalance = signal(false);
  readonly isPaying = signal(false);
  readonly pullDistance = signal(0);
  readonly paymentError = signal<string | null>(null);
  readonly coinBalance = this.products.balance;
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

  /** Найти товар по стабильному коду, включая корзины из прежних сессий. */
  goodById(itemId: CartItem['itemId']) {
    return this.products.findGood(itemId);
  }

  onClear(): void {
    this.cart.clear();
  }

  onPay(): void {
    if (this.isCheckingBalance() || this.isPaying()) return;
    this.paymentError.set(null);
    const validationError = this.getCartValidationError();
    if (validationError) {
      this.paymentError.set(validationError);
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
          this.paymentError.set(refreshedCartError);
          return;
        }
        if (this.total() > balance) {
          this.paymentError.set(`Недостаточно монет: нужно ${this.total()}, доступно ${balance}`);
          return;
        }
        this.isConfirmOpen.set(true);
      },
      error: (error: unknown) => {
        if (this.locationId() === locationId && this.characterId() === characterId) {
          this.paymentError.set(getShopErrorMessage(error));
        }
      },
    });
  }

  onConfirmPay(): void {
    if (this.isPaying() || this.isCheckingBalance()) return;

    const validationError = this.getCartValidationError();
    if (validationError) {
      this.isConfirmOpen.set(false);
      this.paymentError.set(validationError);
      return;
    }
    if (this.coinBalance() === null) {
      this.isConfirmOpen.set(false);
      this.paymentError.set('Не удалось получить баланс персонажа');
      return;
    }

    const request: IShopPurchaseRequest = { items: [] };
    for (const item of this.items()) {
      const good = this.goodById(item.itemId);
      if (!good) {
        this.isConfirmOpen.set(false);
        this.paymentError.set(`Товар «${item.name}» больше не доступен в магазине`);
        return;
      }
      request.items.push({ itemId: good.stockItemId, quantity: item.qty });
    }

    this.isConfirmOpen.set(false);
    this.paymentError.set(null);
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
          this.paymentError.set(getShopErrorMessage(error));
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
    if (!this.products.isLoading() && !this.isCheckingBalance() && !this.isPaying()) {
      this.retryLoad();
    }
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
