import { inject, Injectable, signal, computed } from '@angular/core';
import { forkJoin, map, Subscription, finalize, Observable, tap } from 'rxjs';
import { CurrentChatUserService } from '../../../../../services/current-chat-user.service';
import { ShopApiService, getShopErrorMessage } from '../../../../../services/backend-services/http/shop-api.service';
import { FoodType, FOOD_TYPES, ShopGood } from '../shop.models';
import { IShopItemResponse, IShopPurchaseResponse } from '../../../../../models/shop/shop.interface';
import { ShopCartService } from './shop-cart.service';


@Injectable({ providedIn: 'root' })
export class ShopProductsService {
  private readonly api = inject(ShopApiService);
  private readonly cart = inject(ShopCartService);
  private readonly currentUser = inject(CurrentChatUserService);

  private readonly selectedFoodType = signal<FoodType | 'all'>('all');
  private activeKey: string | null = null;
  private loadedKey: string | null = null;
  private requestId = 0;
  private request: Subscription | null = null;

  readonly goods = signal<ShopGood[]>([]);
  readonly balance = signal<number | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly foodTypes = FOOD_TYPES;

  readonly selectedFoodTypeSignal = this.selectedFoodType.asReadonly();

  readonly filteredGoods = computed(() => {
    const filter = this.selectedFoodType();
    const goods = this.goods();
    if (filter === 'all') return goods;
    return goods.filter((good) => good.foodType === filter);
  });

  load(locationId: number, characterId: number): void {
    const key = this.key(locationId, characterId);
    if (this.activeKey === key && (this.isLoading() || this.loadedKey === key)) return;
    this.fetch(locationId, characterId, key);
  }

  retry(locationId: number, characterId: number): void {
    this.fetch(locationId, characterId, this.key(locationId, characterId), true);
  }

  refreshForPayment(locationId: number, characterId: number): Observable<number> {
    const key = this.key(locationId, characterId);
    const requestId = this.beginFetch(key, true);
    return this.getSnapshot(locationId, characterId).pipe(
      tap({
        next: (snapshot) => this.applySnapshot(key, characterId, requestId, snapshot),
        error: (error: unknown) => this.setError(requestId, error),
      }),
      map((snapshot) => snapshot.balance),
      finalize(() => this.finishFetch(requestId)),
    );
  }

  setFoodType(type: FoodType | 'all'): void {
    this.selectedFoodType.set(type);
  }

  isAvailable(good: ShopGood): boolean {
    return good.stock > 0;
  }

  findGood(itemId: string | number): ShopGood | undefined {
    return this.goods().find((good) => good.itemId === String(itemId));
  }

  private updateBalance(locationId: number, characterId: number, balance: number): void {
    if (this.activeKey === this.key(locationId, characterId)) {
      this.balance.set(balance);
    }
    this.updateCurrentCharacterBalance(characterId, balance);
  }

  applyPurchase(locationId: number, characterId: number, response: IShopPurchaseResponse): void {
    if (this.activeKey === this.key(locationId, characterId)) {
      const updatedByCode = new Map(
        response.purchasedItems.map((item) => {
          const good = this.toGood(item);
          return [good.itemId, good] as const;
        }),
      );
      const updatedGoods = this.goods().map((good) => updatedByCode.get(good.itemId) ?? good);
      this.goods.set(updatedGoods);
      this.cart.syncGoods(updatedGoods);
      this.error.set(null);
    }
    this.updateBalance(locationId, characterId, response.coinBalance);
  }

  private fetch(
    locationId: number,
    characterId: number,
    key: string,
    preserveSnapshot = false,
  ): void {
    const requestId = this.beginFetch(key, preserveSnapshot);
    this.request = this.getSnapshot(locationId, characterId).pipe(
      finalize(() => this.finishFetch(requestId)),
    ).subscribe({
      next: (snapshot) => this.applySnapshot(key, characterId, requestId, snapshot),
      error: (error: unknown) => this.setError(requestId, error),
    });
  }

  private getSnapshot(locationId: number, characterId: number): Observable<{
    goods: ShopGood[];
    balance: number;
  }> {
    return forkJoin({
      items: this.api.getItems(locationId, characterId),
      balance: this.api.getBalance(locationId, characterId),
    }).pipe(
      map(({ items, balance }) => ({
        goods: items.map((item) => this.toGood(item)),
        balance: balance.coinBalance,
      })),
    );
  }

  private beginFetch(key: string, preserveSnapshot = false): number {
    const requestId = ++this.requestId;
    const canPreserveSnapshot = preserveSnapshot && this.activeKey === key;
    this.request?.unsubscribe();
    this.request = null;
    this.activeKey = key;
    this.loadedKey = null;
    if (!canPreserveSnapshot) {
      this.goods.set([]);
      this.balance.set(null);
    }
    this.error.set(null);
    this.isLoading.set(true);
    return requestId;
  }

  private applySnapshot(
    key: string,
    characterId: number,
    requestId: number,
    snapshot: { goods: ShopGood[]; balance: number },
  ): void {
    if (requestId !== this.requestId) return;
    this.goods.set(snapshot.goods);
    this.balance.set(snapshot.balance);
    this.loadedKey = key;
    this.cart.syncGoods(snapshot.goods);
    this.updateCurrentCharacterBalance(characterId, snapshot.balance);
  }

  private setError(requestId: number, error: unknown): void {
    if (requestId === this.requestId) this.error.set(getShopErrorMessage(error));
  }

  private finishFetch(requestId: number): void {
    if (requestId === this.requestId) this.isLoading.set(false);
  }

  private toGood(item: IShopItemResponse): ShopGood {
    return {
      itemId: item.code,
      stockItemId: item.itemId,
      code: item.code,
      name: item.name,
      price: item.price,
      energy: item.energy,
      image: item.image,
      stock: item.stock,
      type: item.type,
      foodType: item.foodType,
    };
  }

  private updateCurrentCharacterBalance(characterId: number, balance: number): void {
    if (this.currentUser.currentChatUser()?.id === characterId) {
      this.currentUser.updateChatUser({ coinBalance: balance });
    }
  }

  private key(locationId: number, characterId: number): string {
    return `${locationId}:${characterId}`;
  }
}
