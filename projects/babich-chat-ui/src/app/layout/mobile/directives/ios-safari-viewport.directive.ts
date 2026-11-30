import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

/**
 * При открытии клавиатуры iOS WebKit может панорамировать visual viewport, из-за
 * чего шапка с `position: fixed` уезжает вверх вместе со страницей.
 *
 * Оболочка следует за visual viewport: верхняя координата и высота берутся
 * напрямую из VisualViewport. Предварительная высота из предыдущего открытия
 * клавиатуры применяется при фокусе, чтобы WebKit не панорамировал страницу
 * до появления клавиатуры.
 *
 * Результат публикуется в CSS-переменные --kb-top / --kb-height и атрибут
 * data-keyboard. Вне редактирования visual viewport не читается вообще: в iOS 26
 * его значения после закрытия клавиатуры бывают неточными.
 */
const MIN_KEYBOARD_PX = 80; // меньше — это не клавиатура (панель Safari, погрешность iOS 26)
const NON_TEXT_INPUT_TYPES = new Set([
  'button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit',
]);

@Directive({
  selector: '[appIosSafariViewport]',
})
export class IosSafariViewportDirective implements OnInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);

  private vv: VisualViewport | null = null;
  private engaged = false;
  private predictionPending = false;
  private initialViewportHeight = 0;
  private lastInset = 0;
  private frame = 0;
  private releaseTimer: ReturnType<typeof setTimeout> | undefined;
  private verifyTimer: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    if (typeof window === 'undefined' || !this.isIos() || !window.visualViewport) return;

    this.vv = window.visualViewport;
    this.host.setAttribute('data-ios-safari', '');
    // Слушатели только пишут в DOM: change detection Angular им не нужен.
    this.zone.runOutsideAngular(() => {
      document.addEventListener('focusin', this.onFocusIn);
      document.addEventListener('focusout', this.onFocusOut);
      this.vv?.addEventListener('resize', this.schedule);
      this.vv?.addEventListener('scroll', this.schedule);
      window.addEventListener('resize', this.schedule);
    });
  }

  ngOnDestroy(): void {
    if (!this.vv) return;

    document.removeEventListener('focusin', this.onFocusIn);
    document.removeEventListener('focusout', this.onFocusOut);
    this.vv.removeEventListener('resize', this.schedule);
    this.vv.removeEventListener('scroll', this.schedule);
    window.removeEventListener('resize', this.schedule);
    cancelAnimationFrame(this.frame);
    clearTimeout(this.releaseTimer);
    clearTimeout(this.verifyTimer);
    this.release();
    this.host.removeAttribute('data-ios-safari');
  }

  private readonly onFocusIn = (event: FocusEvent): void => {
    clearTimeout(this.releaseTimer);
    if (!this.isTextEntry(event.target)) return;

    if (!this.engaged) {
      this.engaged = true;
      this.initialViewportHeight = this.vv?.height ?? window.innerHeight;
      this.host.setAttribute('data-keyboard', '');
      this.apply(0, Math.max(0, this.initialViewportHeight - this.learnedInset()));
    }
    // Если клавиатура так и не появилась (аппаратная на iPad), предсказание снимаем.
    clearTimeout(this.verifyTimer);
    this.verifyTimer = setTimeout(() => {
      this.verifyTimer = undefined;
      this.predictionPending = false;
      const vv = this.vv;
      const inset = this.keyboardInset();
      if (inset >= MIN_KEYBOARD_PX) this.lastInset = inset;
      this.apply(vv?.offsetTop ?? 0, vv?.height ?? window.innerHeight);
    }, 600);
    this.predictionPending = true;
    this.schedule();
  };

  private readonly onFocusOut = (): void => {
    clearTimeout(this.releaseTimer);
    // Переход фокуса между полями даёт focusout → focusin подряд: не дёргаем раскладку.
    this.releaseTimer = setTimeout(() => this.release(), 400);
  };

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.sync();
    });
  };

  private sync(): void {
    const vv = this.vv;
    // При pinch-zoom visual viewport мал по определению, это не клавиатура.
    if (!vv || !this.engaged || vv.scale > 1.01) return;

    const inset = this.keyboardInset();
    if (inset >= MIN_KEYBOARD_PX) {
      clearTimeout(this.verifyTimer);
      this.verifyTimer = undefined;
      this.predictionPending = false;
      this.lastInset = inset;
      this.apply(vv.offsetTop, vv.height);
    } else if (this.lastInset >= MIN_KEYBOARD_PX || !this.predictionPending) {
      this.apply(vv.offsetTop, vv.height);
    } else if (!this.isTextEntry(document.activeElement)) {
      this.release(); // клавиатура ушла
    }
  }

  private release(): void {
    if (this.lastInset >= MIN_KEYBOARD_PX) this.remember(this.lastInset);
    clearTimeout(this.verifyTimer);
    this.lastInset = 0;
    this.initialViewportHeight = 0;
    this.engaged = false;
    this.predictionPending = false;
    this.verifyTimer = undefined;
    this.host.removeAttribute('data-keyboard');
    this.host.style.removeProperty('--kb-top');
    this.host.style.removeProperty('--kb-height');
  }

  private apply(top: number, height: number): void {
    this.host.style.setProperty('--kb-top', `${top}px`);
    this.host.style.setProperty('--kb-height', `${height}px`);
  }

  /** Изменение высоты visual viewport относительно момента фокуса. */
  private keyboardInset(): number {
    return Math.max(0, this.initialViewportHeight - (this.vv?.height ?? this.initialViewportHeight));
  }

  private storageKey(): string {
    return `ios-keyboard-inset:${window.innerWidth < window.innerHeight ? 'portrait' : 'landscape'}`;
  }

  private learnedInset(): number {
    try {
      return Number(localStorage.getItem(this.storageKey())) || 0;
    } catch {
      return 0;
    }
  }

  private remember(inset: number): void {
    try {
      localStorage.setItem(this.storageKey(), String(Math.round(inset)));
    } catch {
      /* приватный режим: просто не запоминаем */
    }
  }

  private isTextEntry(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target instanceof HTMLTextAreaElement) return !target.readOnly && !target.disabled;
    if (target instanceof HTMLInputElement) {
      return !NON_TEXT_INPUT_TYPES.has(target.type) && !target.readOnly && !target.disabled;
    }
    return false;
  }

  /** Любой браузер на iOS/iPadOS: у них один движок и одна модель viewport. */
  private isIos(): boolean {
    const userAgent = navigator.userAgent;
    return (
      /iPhone|iPad|iPod/.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }
}