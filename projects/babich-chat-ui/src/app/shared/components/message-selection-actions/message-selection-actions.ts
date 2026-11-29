import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-message-selection-actions',
  templateUrl: './message-selection-actions.html',
  styleUrl: './message-selection-actions.scss',
})
export class MessageSelectionActions {
  readonly showReply = input(false);
  readonly showDelete = input(false);
  readonly disabled = input(false);

  readonly reply = output<void>();
  readonly copy = output<void>();
  readonly deleteAction = output<void>();
}
