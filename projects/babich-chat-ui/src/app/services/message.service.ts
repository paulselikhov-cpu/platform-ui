import { inject, Injectable, signal } from '@angular/core';
import { HapticsService } from './haptics.service';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error' | 'warning' | 'info';
  text: string;
  repeated: boolean;
}

/**
 * Глобальные всплывающие уведомления (зелёные/красные в правом верхнем углу).
 * Показ через <app-toast /> в корневом шаблоне.
 */
@Injectable({ providedIn: 'root' })
export class MessageService {
  readonly toasts = signal<ToastMessage[]>([]);
  private readonly haptics = inject(HapticsService);
  private seq = 0;
  private readonly lifetimeMs = 3200;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  private show(kind: ToastMessage['kind'], text: string): void {
    const duplicate = this.toasts().find((toast) => toast.kind === kind && toast.text === text);
    if (duplicate) {
      this.clearTimer(duplicate.id);
      const id = ++this.seq;
      this.toasts.update((list) => list.map((toast) => toast.id === duplicate.id
        ? { id, kind, text, repeated: true }
        : toast));
      this.scheduleRemoval(id);
      this.haptics.lightImpact();
      return;
    }

    const id = ++this.seq;
    this.toasts.update((list) => [...list, { id, kind, text, repeated: false }]);
    this.scheduleRemoval(id);
  }

  remove(id: number): void {
    this.clearTimer(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private scheduleRemoval(id: number): void {
    this.timers.set(id, setTimeout(() => this.remove(id), this.lifetimeMs));
  }

  private clearTimer(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  success(text: string): void {
    this.show('success', text);
  }

  error(text: string): void {
    this.show('error', text);
  }

  warning(text: string): void {
    this.show('warning', text);
  }

  info(text: string): void {
    this.show('info', text);
  }

  noAccessMessage() {
    this.show('error', 'Недостаточно прав!');
  }

  errorMessage(): void {
    this.show('error', 'Ошибка подачи заявки!');
  }
}
