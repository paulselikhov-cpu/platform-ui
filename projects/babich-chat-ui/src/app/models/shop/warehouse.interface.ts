export interface WarehouseRestockLine {
  catalogItemId: number;
  itemName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface WarehouseRestockQuote {
  warehousePurchased: boolean;
  batchSize: number;
  costPercent: number;
  totalCost: number;
  shopWalletBalance: number;
  items: WarehouseRestockLine[];
}

export interface WarehouseProduct {
  catalogItemId: number;
  code: string;
  name: string;
  type: string;
  image: string;
  unitCost: number;
  unlimitedStock: boolean;
}
