import { CivicRole } from '../../models/chatUser/chatUser.interface';

export const CIVIC_ROLE_LABELS: Record<CivicRole, string> = {
  [CivicRole.MAYOR]: 'Мэр',
  [CivicRole.CITIZEN]: 'Житель',
  [CivicRole.BUSINESSMAN]: 'Бизнесмен',
};
