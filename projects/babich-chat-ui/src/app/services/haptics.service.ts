import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

@Injectable({ providedIn: 'root' })
export class HapticsService {
  lightImpact(): void {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Haptics')) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch((error: unknown) => {
        console.error('Native haptic feedback failed', error);
        this.vibrateInBrowser();
      });
      return;
    }

    this.vibrateInBrowser();
  }

  private vibrateInBrowser(): void {
    if (
      typeof window === 'undefined'
      || typeof navigator === 'undefined'
      || typeof window.matchMedia !== 'function'
      || !window.matchMedia('(pointer: coarse)').matches
      || typeof navigator.vibrate !== 'function'
    ) {
      return;
    }

    navigator.vibrate(80);
  }
}
