import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

@Directive({
  selector: '[appIosSafariViewport]',
})
export class IosSafariViewportDirective implements OnInit, OnDestroy {
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private active = false;

  ngOnInit(): void {
    if (!this.isIosSafari() || typeof window === 'undefined') return;

    this.active = true;
    this.element.setAttribute('data-ios-safari', '');
  }

  ngOnDestroy(): void {
    if (!this.active || typeof window === 'undefined') return;

    this.element.removeAttribute('data-ios-safari');
  }

  private isIosSafari(): boolean {
    if (typeof navigator === 'undefined') return false;

    const userAgent = navigator.userAgent;
    const isIos =
      /iPhone|iPad|iPod/.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari =
      /Safari/.test(userAgent) &&
      !/(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo)/.test(userAgent);

    return isIos && isSafari;
  }
}
