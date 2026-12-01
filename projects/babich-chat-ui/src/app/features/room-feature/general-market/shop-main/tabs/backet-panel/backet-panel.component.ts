import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ShopCartService, CartItem } from '../../services/shop-cart.service';
import { MOCK_GOODS } from '../../mock-goods';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { CurrentChatUserService } from '../../../../../../services/current-chat-user.service';

@Component({
  selector: 'app-backet-panel',
  imports: [ConfirmModal, CurrencyPipe, DefaultButtonComponent],
  templateUrl: './backet-panel.html',
  styleUrl: './backet-panel.scss',
  standalone: true,
})
export class BacketPanelComponent {
  readonly cart = inject(ShopCartService);
  private readonly currentUser = inject(CurrentChatUserService);

  readonly roomId = input.required<number>();
  readonly locationId = input.required<number>();
  readonly characterId = input.required<number>();

  readonly items = this.cart.itemsList;
  readonly total = this.cart.total;
  readonly isEmpty = this.cart.isEmpty;

  /** Товары из мок-каталога (для отображения доступности/остатка). */
  readonly goods = MOCK_GOODS;

  readonly isConfirmOpen = signal(false);
  readonly paymentError = signal<string | null>(null);
  readonly coinBalance = computed(() => this.currentUser.currentChatUser()?.coinBalance ?? 0);
  readonly canPay = computed(() => !this.isEmpty() && this.total() <= this.coinBalance());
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
      }
    });
  }

  /** Найти товар в мок-каталоге по id (для отображения остатка). */
  goodById(itemId: CartItem['itemId']) {
    return this.goods.find((g) => g.itemId === itemId);
  }

  onClear(): void {
    this.cart.clear();
  }

  onPay(): void {
    this.paymentError.set(null);
    if (!this.canPay()) {
      this.paymentError.set(`Недостаточно монет: нужно ${this.total()}, доступно ${this.coinBalance()}`);
      return;
    }
    this.isConfirmOpen.set(true);
  }

  onConfirmPay(): void {
    if (!this.canPay()) {
      this.isConfirmOpen.set(false);
      this.paymentError.set(`Недостаточно монет: нужно ${this.total()}, доступно ${this.coinBalance()}`);
      return;
    }
    this.isConfirmOpen.set(false);
    this.currentUser.updateChatUser({ coinBalance: this.coinBalance() - this.total() });
    this.paymentError.set(null);
    this.cart.clear();
  }

  onCancelPay(): void {
    this.isConfirmOpen.set(false);
  }
}
