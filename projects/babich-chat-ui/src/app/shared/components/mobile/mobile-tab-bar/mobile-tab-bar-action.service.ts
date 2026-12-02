import { Injectable, signal } from '@angular/core';

export interface MobileTabBarAction {
  label: string;
  disabled: boolean;
  execute: () => void;
}

@Injectable()
export class MobileTabBarActionService {
  readonly action = signal<MobileTabBarAction | null>(null);

  setAction(action: MobileTabBarAction | null): void {
    this.action.set(action);
  }

  clearAction(): void {
    this.action.set(null);
  }
}
