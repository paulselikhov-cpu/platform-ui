import type { LocationType } from './location-type.enum';

export interface ICityLocationAdmin {
  id: number;
  code: string;
  name: string;
  type: LocationType;
  xpLocation: number;
  walletBalance: number;
  locationLevel: number;
  xpThreshold: number;
}
