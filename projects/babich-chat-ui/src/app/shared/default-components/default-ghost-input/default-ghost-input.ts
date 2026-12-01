import { Component, input, output } from '@angular/core';
import type { DefaultBase, DefaultSize } from '../default-base';

@Component({
  selector: 'default-ghost-input',
  standalone: true,
  templateUrl: './default-ghost-input.html',
  styleUrl: './default-ghost-input.scss',
  host: {
    '[attr.data-size]': 'size()',
  },
})
export class DefaultGhostInput implements DefaultBase {
  readonly value = input('');
  readonly size = input<DefaultSize>('m');
  readonly placeholder = input('');
  readonly ariaLabel = input.required<string>();

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();

  onInput(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value);
  }
}
