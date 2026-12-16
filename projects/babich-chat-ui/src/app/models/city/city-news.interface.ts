import { CivicRole } from '../chatUser/chatUser.interface';

export interface CityNewsItem {
  id: number;
  cityId: number;
  authorCharacterId: number;
  authorName: string;
  authorCivicRole: CivicRole;
  content: string;
  createdAt: string;
}
