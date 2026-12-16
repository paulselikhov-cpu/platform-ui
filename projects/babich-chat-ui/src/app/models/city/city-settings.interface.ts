/**
 * Настройки города (админская панель). Соответствует
 * CitySettingsDto на бэке (GET/PUT /api/cities/{id}/settings).
 */
export interface CitySettings {
  electionDurationHours: number;
  electionAliveWindowDays: number;
  electionQuorumPercent: number;
  electionMaxCandidates: number;
  recallDurationHours: number;
  recallAliveWindowDays: number;
  recallQuorumPercent: number;
  shopUnlockCost: number;
  shopTaxPercent: number;
  shopTaxCooldownHours: number;
  warehouseUnlockCost: number;
  warehouseUnlockRequiredLevel: number;
  warehouseRestockBatchSize: number;
  warehouseRestockCostPercent: number;
  breadRewardQuantity: number;
  breadRewardXp: number;
  breadRewardActivityPercent: number;
  breadCooldownHours: number;
}
