import { Component, input, output } from '@angular/core';

export type DefaultGhostButtonIcon = 'back' | 'close';

@Component({
  selector: 'default-ghost-button',
  standalone: true,
  templateUrl: './default-ghost-button.html',
  styleUrl: './default-ghost-button.scss',
})
export class DefaultGhostButton {
  readonly ariaLabel = input.required<string>();
  readonly icon = input<DefaultGhostButtonIcon>('back');
  readonly buttonClick = output<void>();
}
