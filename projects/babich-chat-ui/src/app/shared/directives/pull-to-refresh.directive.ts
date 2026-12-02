import {
  booleanAttribute,
  Directive,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
} from '@angular/core';

@Directive({
  selector: '[appPullToRefresh]',
})
export class PullToRefreshDirective {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly appPullToRefreshDisabled = input(false, { transform: booleanAttribute });
  readonly appPullToRefreshRefreshEnabled = input(true, { transform: booleanAttribute });
  readonly refreshRequested = output<void>();
  readonly pullDistanceChange = output<number>();
  readonly pullingChange = output<boolean>();

  private pullStartY: number | null = null;
  private pullDistanceValue = 0;
  private readonly PULL_REFRESH_THRESHOLD = 64;

  @HostListener('touchstart', ['$event'])
  onTouchStart(event: TouchEvent): void {
    if (this.appPullToRefreshDisabled()) return;

    const touch = event.touches[0];
    this.pullStartY =
      touch && this.elementRef.nativeElement.scrollTop <= 0 ? touch.clientY : null;
    this.setPullDistance(0);
    this.pullingChange.emit(this.pullStartY != null);
  }

  @HostListener('touchmove', ['$event'])
  onTouchMove(event: TouchEvent): void {
    if (this.appPullToRefreshDisabled() || this.pullStartY == null) return;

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

  private finishPull(): void {
    const shouldRefresh =
      !this.appPullToRefreshDisabled() &&
      this.appPullToRefreshRefreshEnabled() &&
      this.pullDistanceValue >= this.PULL_REFRESH_THRESHOLD;
    this.pullStartY = null;
    this.pullingChange.emit(false);
    this.setPullDistance(0);
    if (shouldRefresh) this.refreshRequested.emit();
  }

  private setPullDistance(distance: number): void {
    this.pullDistanceValue = distance;
    this.pullDistanceChange.emit(distance);
  }
}
