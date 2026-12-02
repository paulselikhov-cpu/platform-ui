import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ChatTabRouteStore {
  private locationListTab: 'mine' | 'system' = 'mine';
  private settingsReturnRoute: string | null = null;
  private districtSettingsReturnRoute: string | null = null;
  private workReturnRoute: string | null = null;

  rememberLocationListTab(tab: 'mine' | 'system'): void {
    this.locationListTab = tab;
  }

  get rememberedLocationListTab(): 'mine' | 'system' {
    return this.locationListTab;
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

  rememberDistrictSettingsReturnRoute(route: string): void {
    this.districtSettingsReturnRoute = route;
  }

  consumeDistrictSettingsReturnRoute(): string | null {
    const route = this.districtSettingsReturnRoute;
    this.districtSettingsReturnRoute = null;
    return route;
  }

  clearDistrictSettingsReturnRoute(): void {
    this.districtSettingsReturnRoute = null;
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
