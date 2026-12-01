import { Injectable, signal, computed } from '@angular/core';
import { ShopGood } from '../shop.models';

export interface CartItem {
  itemId: string | number;
  name: string;
  price: number;
  qty: number;
  image?: string;
  energy?: number | null;
}

/**
 * Корзина пользователя. Состояние в localStorage по ключу
 * `babich_market_cart_{characterId}`. Не шарится между персонажами.
 */
@Injectable({ providedIn: 'root' })
export class ShopCartService {
  private readonly characterId = signal<number | null>(null);

  private items = signal<CartItem[]>([]);

  readonly itemsList = this.items.asReadonly();

  readonly total = computed(() =>
    this.items().reduce((sum, it) => sum + it.price * it.qty, 0)
  );

  readonly isEmpty = computed(() => this.items().length === 0);

  /** Привязать корзину к персонажу (загрузить из localStorage). */
  bind(characterId: number): void {
    if (this.characterId() === characterId) return;
    this.characterId.set(characterId);
    this.items.set(this.loadFromStorage(characterId));
  }

  /** Отвязать персонажа (очистить состояние в памяти, данные в localStorage остаются). */
  unbind(): void {
    this.characterId.set(null);
    this.items.set([]);
  }

  add(item: CartItem): void {
    const id = this.characterId();
    if (id === null) return;
    const items = this.items();
    const existing = items.find((i) => i.itemId === item.itemId);
    if (existing) {
      const qty = existing.qty + item.qty;
      this.items.set(
        qty > 0
          ? items.map((i) => (i.itemId === item.itemId ? { ...i, qty } : i))
          : items.filter((i) => i.itemId !== item.itemId),
      );
    } else if (item.qty > 0) {
      this.items.set([...items, { ...item }]);
    } else {
      return;
    }
    this.saveToStorage(id);
  }

  remove(itemId: string | number): void {
    const id = this.characterId();
    if (id === null) return;
    this.items.set(this.items().filter((i) => i.itemId !== itemId));
    this.saveToStorage(id);
  }

  setQty(itemId: string | number, qty: number, maxQty?: number): void {
    const id = this.characterId();
    if (id === null) return;
    if (qty <= 0) {
      this.remove(itemId);
      return;
    }
    const nextQty = maxQty === undefined ? qty : Math.min(qty, maxQty);
    this.items.set(
      this.items().map((i) => (i.itemId === itemId ? { ...i, qty: nextQty } : i))
    );
    this.saveToStorage(id);
  }

  clear(): void {
    const id = this.characterId();
    if (id === null) return;
    this.items.set([]);
    this.saveToStorage(id);
  }

  clearForCharacter(characterId: number): void {
    this.saveToStorage(characterId, []);
    if (this.characterId() === characterId) {
      this.items.set([]);
    }
  }

  syncGoods(goods: readonly ShopGood[]): void {
    const characterId = this.characterId();
    if (characterId === null) return;

    const goodsByCode = new Map(goods.map((good) => [good.itemId, good] as const));
    const updatedItems = this.items().map((item) => {
      const good = goodsByCode.get(String(item.itemId));
      return good
        ? {
            ...item,
            name: good.name,
            price: good.price,
            image: good.image,
            energy: good.energy,
          }
        : item;
    });
    this.items.set(updatedItems);
    this.saveToStorage(characterId);
  }

  private key(characterId: number): string {
    return `babich_market_cart_${characterId}`;
  }

  private loadFromStorage(characterId: number): CartItem[] {
    try {
      const raw = localStorage.getItem(this.key(characterId));
      if (!raw) return [];
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  private saveToStorage(characterId: number, items: CartItem[] = this.items()): void {
    try {
      localStorage.setItem(this.key(characterId), JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }
}
