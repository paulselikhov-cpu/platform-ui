import {
  IChatUser,
  ChatRole,
  CivicRole,
  Profession,
} from '../../../models/chatUser/chatUser.interface';
import {
  DTItemOption,
  DTColumn,
} from '../../default-components/default-table/default-table.component';

const toOptions = (order: string[], labels: Record<string, string>): DTItemOption[] => order.map((v) => ({ value: v, label: labels[v] ?? v }));

export type EditableKey = 'role'| 'civicRole'| 'profession'| 'coinBalance'| 'energy'| 'rating'| 'xpUser';
export type Editable = Pick<IChatUser, EditableKey>;

export const ROLE_ITEMS: ChatRole[] = [
  ChatRole.ADMIN,
  ChatRole.MODERATOR,
  ChatRole.USER,
];

export const CIVIC_ROLE_ITEMS: CivicRole[] = [
  CivicRole.MAYOR,
  CivicRole.CITIZEN,
  CivicRole.BUSINESSMAN,
];

export const PROFESSION_ITEMS: Profession[] = [
  Profession.UNEMPLOYED,
  Profession.DVORNIK,
];


const ROLE_LABELS: Record<string, string> = {
  [ChatRole.ADMIN]: 'Администратор',
  [ChatRole.MODERATOR]: 'Модератор',
  [ChatRole.USER]: 'Пользователь',
};

const CIVIC_ROLE_LABELS: Record<string, string> = {
  [CivicRole.MAYOR]: 'Мэр',
  [CivicRole.CITIZEN]: 'Житель',
  [CivicRole.BUSINESSMAN]: 'Бизнесмен',
};

const PROFESSION_LABELS: Record<string, string> = {
  [Profession.UNEMPLOYED]: 'Безработный',
  [Profession.DVORNIK]: 'Дворник',
};

export const userTableColumns: DTColumn[] = [
  { key: 'characterName', label: 'Персонаж' },
  { key: 'username', label: 'Аккаунт' },
  {
    key: 'role',
    label: 'Роль',
    type: 'select',
    options: toOptions(ROLE_ITEMS, ROLE_LABELS),
  },
  {
    key: 'civicRole',
    label: 'Гражданская роль',
    type: 'select',
    options: toOptions(CIVIC_ROLE_ITEMS, CIVIC_ROLE_LABELS),
  },
  {
    key: 'profession',
    label: 'Профессия',
    type: 'select',
    options: toOptions(PROFESSION_ITEMS, PROFESSION_LABELS),
  },
  {
    key: 'coinBalance',
    label: 'Монеты',
    type: 'input',
    inputType: 'number',
    min: 0,
    width: '110px',
  },
  {
    key: 'energy',
    label: 'Энергия',
    type: 'input',
    inputType: 'number',
    min: 0,
    max: 100,
    width: '90px',
  },
  {
    key: 'xpUser',
    label: 'XP',
    type: 'input',
    inputType: 'number',
    min: 0,
    width: '110px',
  },
  {
    key: 'rating',
    label: 'Рейтинг',
    type: 'input',
    inputType: 'number',
    min: 0,
    width: '90px',
  },
];
