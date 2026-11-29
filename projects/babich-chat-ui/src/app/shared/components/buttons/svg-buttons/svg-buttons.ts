import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-svg-buttons',
  templateUrl: './svg-buttons.html',
  styleUrl: './svg-buttons.scss',
})
export class SvgButtons {
  readonly showReply = input(false);
  readonly showDelete = input(false);
  readonly disabled = input(false);

  readonly reply = output<void>();
  readonly copy = output<void>();
  readonly deleteAction = output<void>();
}
