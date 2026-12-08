import { CivicRole } from '../chatUser/chatUser.interface';

export interface DistrictNewsItem {
  id: number;
  districtId: number;
  authorCharacterId: number;
  authorName: string;
  authorCivicRole: CivicRole;
  content: string;
  createdAt: string;
}
