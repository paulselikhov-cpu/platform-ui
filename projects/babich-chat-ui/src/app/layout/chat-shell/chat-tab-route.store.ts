import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ChatTabRouteStore {
  // Последний URL нижней вкладки — для восстановления экрана после переключения.
  private locationRoute: string | null = null;
  private locationListTab: 'mine' | 'system' = 'mine';
  private districtRoute: string | null = null;
  private profileRoute: string | null = null;
  private settingsReturnRoute: string | null = null;
  private workReturnRoute: string | null = null;

  rememberLocationListTab(tab: 'mine' | 'system'): void {
    this.locationListTab = tab;
  }

  get rememberedLocationListTab(): 'mine' | 'system' {
    return this.locationListTab;
  }

  rememberLocationRoute(route: string): void {
    this.locationRoute = route;
  }

  get rememberedLocationRoute(): string | null {
    return this.locationRoute;
  }

  clearLocationRoute(): void {
    this.locationRoute = null;
  }

  rememberDistrictRoute(route: string): void {
    this.districtRoute = route;
  }

  get rememberedDistrictRoute(): string | null {
    return this.districtRoute;
  }

  rememberProfileRoute(route: string): void {
    this.profileRoute = route;
  }

  rememberSettingsReturnRoute(route: string): void {
    this.settingsReturnRoute = route;
  }

  get rememberedSettingsReturnRoute(): string | null {
    return this.settingsReturnRoute;
  }

  clearSettingsReturnRoute(): void {
    this.settingsReturnRoute = null;
  }

  get rememberedProfileRoute(): string | null {
    return this.profileRoute;
  }

  rememberWorkReturnRoute(route: string): void {
    this.workReturnRoute = route;
  }

  consumeWorkReturnRoute(): string | null {
    const route = this.workReturnRoute;
    this.workReturnRoute = null;
    return route;
  }
}
