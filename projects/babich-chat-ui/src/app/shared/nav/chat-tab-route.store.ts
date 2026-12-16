import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ChatTabRouteStore {
  private locationListTab: 'mine' | 'system' = 'mine';
  private settingsReturnRoute: string | null = null;
  private citySettingsReturnRoute: string | null = null;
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

  rememberCitySettingsReturnRoute(route: string): void {
    this.citySettingsReturnRoute = route;
  }

  consumeCitySettingsReturnRoute(): string | null {
    const route = this.citySettingsReturnRoute;
    this.citySettingsReturnRoute = null;
    return route;
  }

  clearCitySettingsReturnRoute(): void {
    this.citySettingsReturnRoute = null;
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
