import { Component, input, output } from '@angular/core';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultTable } from '../../default-components/default-table/default-table.component';
import type {
  DTCellChange,
  DTColumn,
  DTItem,
} from '../../default-components/default-table/default-table.component';

@Component({
  selector: 'app-district-admin-table',
  standalone: true,
  templateUrl: './district-admin-table.html',
  styleUrl: './district-admin-table.scss',
  imports: [DefaultButtonComponent, DefaultTable],
})
export class DistrictAdminTable {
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
