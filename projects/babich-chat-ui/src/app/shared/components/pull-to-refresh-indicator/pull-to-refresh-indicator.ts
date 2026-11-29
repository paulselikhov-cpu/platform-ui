import { booleanAttribute, Component, input } from '@angular/core';

@Component({
  selector: 'app-pull-to-refresh-indicator',
  standalone: true,
  template: `
    @if (refreshing() || pullDistance() > 0) {
      <div
        class="pull-refresh-indicator"
        [class.pull-refresh-indicator--active]="refreshing()"
        [style.height.px]="refreshing() ? 40 : pullDistance()"
        role="status"
        [attr.aria-label]="label()"
      >
        <span></span>
      </div>
    }
  `,
  styleUrl: './pull-to-refresh-indicator.scss',
})
export class PullToRefreshIndicator {
  readonly refreshing = input(false, { transform: booleanAttribute });
  readonly pullDistance = input(0);
  readonly label = input('Обновление');
}
