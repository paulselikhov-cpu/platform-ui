import { Component, input, output } from '@angular/core';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultTable } from '../../default-components/default-table/default-table.component';
import type {
  DTCellChange,
  DTColumn,
  DTItem,
} from '../../default-components/default-table/default-table.component';

@Component({
  selector: 'app-city-admin-table',
  standalone: true,
  templateUrl: './city-admin-table.html',
  styleUrl: './city-admin-table.scss',
  imports: [DefaultButtonComponent, DefaultTable],
})
export class CityAdminTable {
  readonly columns = input.required<DTColumn[]>();
  readonly items = input<DTItem[]>([]);
  readonly loading = input(false);
  readonly saving = input(false);
  readonly hasChanges = input(false);
  readonly emptyText = input('Нет данных');
  readonly searchLabel = input.required<string>();
  readonly searchValue = input('');
  readonly trackKey = input('id');

  readonly cellChange = output<DTCellChange>();
  readonly searchChange = output<string>();
  readonly save = output<void>();
}
