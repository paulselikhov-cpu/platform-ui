import { Directive, HostListener, output } from '@angular/core';

@Directive({
  selector: '[appSwipeTabs]',
})
export class SwipeTabsDirective {
  readonly swipeTabs = output<'left' | 'right'>();

  private startX: number | null = null;
  private startY: number | null = null;
  private readonly SWIPE_THRESHOLD = 60;
  private readonly HORIZONTAL_DOMINANCE = 1.25;

  @HostListener('touchstart', ['$event'])
  onTouchStart(event: TouchEvent): void {
    this.startX = null;
    this.startY = null;
    if (event.touches.length !== 1) return;

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.closest('input, textarea, select, [contenteditable="true"]')
    ) {
      return;
    }

    const touch = event.touches[0];
    if (!touch) return;
    this.startX = touch.clientX;
    this.startY = touch.clientY;
  }

  @HostListener('touchend', ['$event'])
  onTouchEnd(event: TouchEvent): void {
    if (event.touches.length > 0) {
      this.reset();
      return;
    }

    const touch = event.changedTouches[0];
    if (!touch || this.startX == null || this.startY == null) {
      this.reset();
      return;
    }

    const deltaX = touch.clientX - this.startX;
    const deltaY = touch.clientY - this.startY;
    this.reset();

    if (
      Math.abs(deltaX) < this.SWIPE_THRESHOLD ||
      Math.abs(deltaX) < Math.abs(deltaY) * this.HORIZONTAL_DOMINANCE
    ) {
      return;
    }

    this.swipeTabs.emit(deltaX < 0 ? 'left' : 'right');
  }

  @HostListener('touchcancel')
  onTouchCancel(): void {
    this.reset();
  }

  private reset(): void {
    this.startX = null;
    this.startY = null;
  }
}
