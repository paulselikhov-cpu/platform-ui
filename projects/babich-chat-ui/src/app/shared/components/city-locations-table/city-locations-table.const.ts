import type { DTColumn } from '../../default-components/default-table/default-table.component';

export const locationTableColumns: DTColumn[] = [
  { key: 'name', label: 'Локация' },
  { key: 'code', label: 'Код' },
  { key: 'type', label: 'Тип' },
  { key: 'locationLevel', label: 'Уровень' },
  {
    key: 'walletBalance',
    label: 'Баланс',
    type: 'input',
    inputType: 'number',
    min: 0,
    max: Number.MAX_SAFE_INTEGER,
    width: '120px',
  },
  {
    key: 'xpLocation',
    label: 'XP',
    type: 'input',
    inputType: 'number',
    min: 0,
    max: Number.MAX_SAFE_INTEGER,
    width: '120px',
  },
];
