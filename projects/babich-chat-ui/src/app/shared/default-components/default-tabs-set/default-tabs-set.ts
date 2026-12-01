import { Component, input, output } from '@angular/core';
import type { DefaultBase, DefaultSize } from '../default-base';

export interface DefaultTabOption {
  id: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

export type DefaultTabsSetSize = DefaultSize;
export type DefaultTabsSetType = 'primary' | 'secondary' | 'success' | 'danger' | 'warning';
export type DefaultTabsSetMode = 'default' | 'ghost';

@Component({
  selector: 'default-tabs-set',
  standalone: true,
  templateUrl: './default-tabs-set.html',
  styleUrl: './default-tabs-set.scss',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-type]': 'type()',
    '[attr.data-mode]': 'mode()',
    '[class.is-gap]': 'isGap()',
    '[class.is-nowrap]': 'nowrap()',
  },
})
export class DefaultTabsSet implements DefaultBase<DefaultTabsSetSize> {
  readonly tabs = input<DefaultTabOption[]>([]);
  readonly activeTab = input('');
  readonly type = input<DefaultTabsSetType>('secondary');
  readonly mode = input<DefaultTabsSetMode>('default');
  readonly size = input<DefaultTabsSetSize>('m');
  readonly isGap = input(false);
  readonly disabled = input(false);
  readonly nowrap = input(false);
  readonly ariaLabel = input('Вкладки');

  readonly activeTabChange = output<string>();
}
