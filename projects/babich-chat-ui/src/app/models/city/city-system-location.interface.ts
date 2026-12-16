import { SystemLocationCode } from '../location/location-type.enum';

export interface CitySystemLocationStatus {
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

export interface CitySystemLocationOverview {
  cityId: number;
  cityLevel: number;
  mayorOfficeBalance: number;
  locations: CitySystemLocationStatus[];
}
