export interface IShopItemResponse {
  itemId: number;
  catalogItemId: number;
  code: string;
  name: string;
  type: string;
  foodType: string | null;
  energy: number | null;
  image: string;
  price: number;
  stock: number;
}

export interface IShopBalanceResponse {
  characterId: number;
  coinBalance: number;
}

export interface IShopPurchaseRequest {
  items: Array<{ itemId: number; quantity: number }>;
}

export interface IShopPurchaseResponse {
  totalAmount: number;
  coinBalance: number;
  purchasedItems: IShopItemResponse[];
}

export interface IUserInventoryItemResponse {
  catalogItemId: number;
  code: string;
  name: string;
  type: string;
  foodType: string | null;
  energy: number | null;
  image: string;
  quantity: number;
}

export interface IUseInventoryItemResponse {
  catalogItemId: number;
  remainingQuantity: number;
  energyRestored: number;
  currentEnergy: number;
}
