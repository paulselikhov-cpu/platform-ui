export interface MayorEngineOverview {
  districtId: number;
  districtName: string;
  districtLevel: number;
  districtXp: number;
  nextLevelNumber: number | null;
  nextLevelXpThreshold: number | null;
  nextLevelUpgradeCost: number | null;
  mayorOfficeBalance: number;
  levelUpRequirementsMet: boolean;
  canLevelUp: boolean;
  districtXpProgressPercent: number;
  mayorActivityPercent: number;
  mayorActivityUpdatedAt: string | null;
  mayorActivityExpiresAt: string | null;
  taxCollectionAvailableAt: string | null;
  newsPublicationAvailableAt: string | null;
  breadDistributionAvailableAt: string | null;
  breadCooldownHours: number;
  breadRewardQuantity: number;
  breadRewardXp: number;
  breadRewardActivityPercent: number;
  shopPurchased: boolean;
  shopTaxPercent: number;
  shopTaxCooldownHours: number;
  levels: MayorEngineLevel[];
}

export interface MayorEngineLevel {
  levelNumber: number;
  xpThreshold: number;
  mayorFeatures: string;
  unlocked: boolean;
  tasks: MayorEngineTask[];
}

export interface MayorEngineTask {
  code: string;
  title: string;
  description: string;
  mandatory: boolean;
  repeatable: boolean;
  progress: number;
  targetCount: number;
  rewardXp: number;
  progressPercent: number;
  completedCycles: number;
  status: 'LOCKED' | 'IN_PROGRESS' | 'COMPLETED';
}
