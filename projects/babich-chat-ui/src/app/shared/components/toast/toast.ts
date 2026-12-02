import { Component, inject, signal } from '@angular/core';
import { MessageService } from '../../../services/message.service';

/**
 * Всплывающие уведомления (глобальные, один инстанс на приложение).
 *
 * Список и время жизни сообщений ведёт `MessageService`; компонент только
 * рисует. На мобильном экране тосты встают сверху, но ниже выреза камеры
 * (`safe-area-inset-top`), иначе их перекрывает статус-бар.
 */
@Component({
  selector: 'app-toast',
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
})
export class Toast {
  protected readonly messageService = inject(MessageService);
  readonly swipingToastId = signal<number | null>(null);
  readonly swipeOffsetX = signal(0);

  private swipeGesture: {
    toastId: number;
    pointerId: number;
    startX: number;
    startY: number;
    axis: 'horizontal' | 'vertical' | null;
  } | null = null;

  startSwipe(event: PointerEvent, toastId: number): void {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;

    this.swipeGesture = {
      toastId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: null,
    };
    this.swipingToastId.set(toastId);
    this.swipeOffsetX.set(0);

    if (event.currentTarget instanceof HTMLElement) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  moveSwipe(event: PointerEvent): void {
    const gesture = this.swipeGesture;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const offsetX = event.clientX - gesture.startX;
    const offsetY = event.clientY - gesture.startY;
    if (gesture.axis === null && Math.max(Math.abs(offsetX), Math.abs(offsetY)) >= 8) {
      gesture.axis = Math.abs(offsetX) > Math.abs(offsetY) ? 'horizontal' : 'vertical';
    }

    if (gesture.axis === 'horizontal') {
      this.swipeOffsetX.set(offsetX);
    }
  }

  endSwipe(event: PointerEvent): void {
    const gesture = this.swipeGesture;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const shouldDismiss = gesture.axis === 'horizontal' &&
      Math.abs(event.clientX - gesture.startX) >= 56;
    this.resetSwipe();

    if (shouldDismiss) {
      this.messageService.remove(gesture.toastId);
    }
  }

  cancelSwipe(event: PointerEvent): void {
    if (this.swipeGesture?.pointerId === event.pointerId) {
      this.resetSwipe();
    }
  }

  private resetSwipe(): void {
    this.swipeGesture = null;
    this.swipingToastId.set(null);
    this.swipeOffsetX.set(0);
  }
}
