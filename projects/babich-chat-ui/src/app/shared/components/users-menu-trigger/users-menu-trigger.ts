import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-users-menu-trigger',
  templateUrl: './users-menu-trigger.html',
  styleUrl: './users-menu-trigger.scss',
})
export class UsersMenuTrigger {
  readonly count = input<number | null>(null);
  readonly size = input<'default' | 'mobile'>('default');
  readonly triggerClick = output<HTMLElement>();

  onClick(event: MouseEvent): void {
    if (event.currentTarget instanceof HTMLButtonElement) {
      this.triggerClick.emit(event.currentTarget);
    }
  }
}
