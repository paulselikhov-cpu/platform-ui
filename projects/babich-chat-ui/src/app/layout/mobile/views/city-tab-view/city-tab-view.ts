import { Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CityNewsFeed } from '../../../../shared/components/city-news-feed/city-news-feed';
import { NotificationSettingsMenu } from '../../../../shared/menu/my-notifications-menu/my-notifications-menu';
import { CityInfoMenu } from '../../../../shared/menu/city-info-menu/city-info-menu';
import { DefaultTabsSet, DefaultTabOption } from '../../../../shared/default-components/default-tabs-set/default-tabs-set';
import { SwipeTabsDirective } from '../../../../shared/directives/swipe-tabs.directive';
import { PullToRefresh } from '../../../../shared/components/pull-to-refresh/pull-to-refresh';

const CITY_INFO_ROUTES = new Set([
  '/chat/city/info',
  '/chat/city/info/rules',
  '/chat/city/info/city-hall',
  '/chat/city/info/police',
]);

/**
 * Экран вкладки «Город»: новости, уведомления и сведения о городе.
 *
 */
@Component({
  selector: 'app-city-tab-view',
  imports: [
    CityNewsFeed,
    NotificationSettingsMenu,
    CityInfoMenu,
    DefaultTabsSet,
    PullToRefresh,
    SwipeTabsDirective,
  ],
  templateUrl: './city-tab-view.html',
  styleUrl: './city-tab-view.scss',
})
export class CityTabView {
  readonly tabs: DefaultTabOption[] = [
    { id: 'news', label: 'Новости' },
    { id: 'notifications', label: 'Уведомления' },
    { id: 'info', label: 'О городе' },
  ];

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  /** Активная вкладка города берётся из URL, чтобы deep-link открывал нужный раздел. */
  readonly segment = signal<'news' | 'notifications' | 'info'>(
    this.route.snapshot.data['citySegment'] ?? 'news',
  );
  readonly infoRoute = signal(this.initialInfoRoute());
  readonly refreshing = signal(false);
  readonly infoRouteQueryParams = computed(() => ({
    cityInfoRoute: this.infoRoute(),
  }));
  private readonly newsFeed = viewChild(CityNewsFeed);
  private readonly notificationsMenu = viewChild(NotificationSettingsMenu);
  private refreshFinishTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.segment.set(data['citySegment'] ?? 'news');
    });
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const infoRoute = params.get('cityInfoRoute');
        if (infoRoute && CITY_INFO_ROUTES.has(infoRoute)) {
          this.infoRoute.set(infoRoute);
        }
      });
    this.destroyRef.onDestroy(() => {
      if (this.refreshFinishTimer != null) clearTimeout(this.refreshFinishTimer);
    });
  }

  private initialInfoRoute(): string {
    const currentPath = this.router.url.split(/[?#]/, 1)[0];
    if (CITY_INFO_ROUTES.has(currentPath)) {
      return currentPath;
    }

    const savedRoute = this.route.snapshot.queryParamMap.get('cityInfoRoute');
    return savedRoute && CITY_INFO_ROUTES.has(savedRoute)
      ? savedRoute
      : '/chat/city/info';
  }

  onSegmentChange(segment: string): void {
    switch (segment) {
      case 'news':
        void this.router.navigate(['/chat/city'], { queryParams: this.infoRouteQueryParams() });
        break;
      case 'notifications':
        void this.router.navigate(['/chat/city/notifications'], { queryParams: this.infoRouteQueryParams() });
        break;
      case 'info':
        void this.router.navigate([this.infoRoute()]);
        break;
    }
  }

  onTabsSwipe(direction: 'left' | 'right'): void {
    const segments = ['news', 'notifications', 'info'] as const;
    const index = segments.indexOf(this.segment());
    const nextIndex = index + (direction === 'left' ? 1 : -1);
    const nextSegment = segments[nextIndex];
    if (nextSegment) this.onSegmentChange(nextSegment);
  }

  onRefreshRequested(): void {
    if (this.segment() === 'info' || this.refreshing()) return;

    const menu = this.segment() === 'notifications' ? this.notificationsMenu() : undefined;
    const newsFeed = this.segment() === 'news' ? this.newsFeed() : undefined;
    if (menu?.loading() || newsFeed?.loading()) return;

    const startedAt = Date.now();
    this.refreshing.set(true);
    if (menu) {
      menu.load(undefined, () => this.finishRefresh(startedAt));
      return;
    }

    if (newsFeed) {
      newsFeed.load(() => this.finishRefresh(startedAt));
      return;
    }

    this.finishRefresh(startedAt);
  }

  private finishRefresh(startedAt: number): void {
    const remaining = Math.max(0, 700 - (Date.now() - startedAt));
    const finish = (): void => {
      this.refreshFinishTimer = null;
      this.refreshing.set(false);
    };

    if (remaining === 0) {
      finish();
      return;
    }

    this.refreshFinishTimer = setTimeout(finish, remaining);
  }
}