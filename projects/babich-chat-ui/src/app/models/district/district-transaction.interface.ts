export interface DistrictTransactionItem {
  id: number;
  createdAt: string;
  characterId: number;
  characterName: string;
  username: string;
  resourceType: string;
  amount: number;
  reason: string;
  relatedEntityId: number | null;
}

export interface DistrictTransactionsPage {
  items: DistrictTransactionItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface DistrictTransactionFilters {
  from?: string;
  to?: string;
  characterQuery?: string;
  resourceType?: string;
  reason?: string;
  direction?: 'INCOME' | 'EXPENSE';
  relatedEntityId?: number;
  page: number;
  size: number;
}
