export type FoodType = 'meat' | 'vegetable' | 'drink' | 'dairy' | 'bakery';

export interface ShopGood {
  /** Stable cart key; existing localStorage entries already store the product code. */
  itemId: string;
  stockItemId: number;
  code: string;
  name: string;
  price: number;
  energy: number | null;
  image: string;
  stock: number;
  type: string;
  foodType: string | null;
}

export const FOOD_TYPES: FoodType[] = ['meat', 'vegetable', 'drink', 'dairy', 'bakery'];

export const FOOD_TYPE_LABELS: Record<FoodType, string> = {
  meat: 'Мясо',
  vegetable: 'Овощи',
  drink: 'Напитки',
  dairy: 'Молочное',
  bakery: 'Выпечка',
};
