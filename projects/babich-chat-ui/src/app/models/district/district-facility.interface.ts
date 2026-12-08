export interface DistrictFacilityStatus {
  code: 'SHOP' | 'WAREHOUSE';
  isActive: boolean;
  availableToPurchase: boolean;
  purchaseCost: number;
  requiredLevel: number;
  ownerId: number | null;
  ownerName: string | null;
}

export interface ShopDirectorCandidate {
  characterId: number;
  characterName: string;
}

export interface DistrictExpansionOverview {
  districtId: number;
  districtLevel: number;
  mayorOfficeBalance: number;
  shop: DistrictFacilityStatus;
  warehouse: DistrictFacilityStatus;
}
