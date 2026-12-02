import {
  booleanAttribute,
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

@Component({
  selector: '[appPullToRefresh]',
  standalone: true,
  template: `
    @if (showIndicator() && (refreshing() || pullDistance() > 0)) {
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
    <ng-content />
  `,
  styleUrl: './pull-to-refresh.scss',
})
export class PullToRefresh {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly disabled = input(false, { transform: booleanAttribute });
  readonly refreshEnabled = input(true, { transform: booleanAttribute });
  readonly refreshing = input(false, { transform: booleanAttribute });
  readonly showIndicator = input(true, { transform: booleanAttribute });
  readonly label = input('Обновление');

  readonly refresh = output<void>();
  readonly pullDistanceChange = output<number>();
  readonly pullingChange = output<boolean>();

  readonly pullDistance = signal(0);

  private pullStartY: number | null = null;
  private readonly pullRefreshThreshold = 64;

  @HostListener('touchstart', ['$event'])
  onTouchStart(event: TouchEvent): void {
    if (this.isDisabled()) return;

    const touch = event.touches[0];
    this.pullStartY =
      touch && this.elementScrollTop() <= 0 ? touch.clientY : null;
    this.setPullDistance(0);
    this.pullingChange.emit(this.pullStartY != null);
  }

  @HostListener('touchmove', ['$event'])
  onTouchMove(event: TouchEvent): void {
    if (this.isDisabled() || this.pullStartY == null) return;

    const touch = event.touches[0];
    if (!touch) return;

    const distance = touch.clientY - this.pullStartY;
    if (distance <= 0) {
      this.pullStartY = null;
      this.pullingChange.emit(false);
      this.setPullDistance(0);
      return;
    }

    event.preventDefault();
    this.setPullDistance(Math.min(distance, 80));
  }

  @HostListener('touchend')
  onTouchEnd(): void {
    this.finishPull();
  }

  @HostListener('touchcancel')
  onTouchCancel(): void {
    this.finishPull();
  }

  private elementScrollTop(): number {
    return this.elementRef.nativeElement.scrollTop;
  }

  private finishPull(): void {
    const shouldRefresh =
      !this.isDisabled() &&
      this.refreshEnabled() &&
      this.pullDistance() >= this.pullRefreshThreshold;
    this.pullStartY = null;
    this.pullingChange.emit(false);
    this.setPullDistance(0);
    if (shouldRefresh) this.refresh.emit();
  }

  private isDisabled(): boolean {
    return this.disabled() || this.refreshing();
  }

  private setPullDistance(distance: number): void {
    this.pullDistance.set(distance);
    this.pullDistanceChange.emit(distance);
  }
}
