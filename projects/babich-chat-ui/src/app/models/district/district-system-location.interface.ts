import { SystemLocationCode } from '../location/location-type.enum';

export interface DistrictSystemLocationStatus {
  code: SystemLocationCode;
  name: string;
  isOpen: boolean;
  availableToOpen: boolean;
  openingCost: number | null;
  requiredLevel: number | null;
  openedAt: string | null;
  ownerId: number | null;
  ownerName: string | null;
}

export interface SystemLocationDirectorCandidate {
  characterId: number;
  characterName: string;
}

export interface DistrictSystemLocationOverview {
  districtId: number;
  districtLevel: number;
  mayorOfficeBalance: number;
  locations: DistrictSystemLocationStatus[];
}
