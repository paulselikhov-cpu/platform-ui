import { Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DistrictNewsFeed } from '../../../../shared/components/district-news-feed/district-news-feed';
import { NotificationSettingsMenu } from '../../../../shared/menu/my-notifications-menu/my-notifications-menu';
import { DistrictInfoMenu } from '../../../../shared/menu/district-info-menu/district-info-menu';
import { DefaultTabsSet, DefaultTabOption } from '../../../../shared/default-components/default-tabs-set/default-tabs-set';
import { PullToRefreshDirective } from '../../../../shared/directives/pull-to-refresh.directive';
import { SwipeTabsDirective } from '../../../../shared/directives/swipe-tabs.directive';
import { PullToRefreshIndicator } from '../../../../shared/components/pull-to-refresh-indicator/pull-to-refresh-indicator';

const DISTRICT_INFO_ROUTES = new Set([
  '/chat/district/info',
  '/chat/district/info/rules',
  '/chat/district/info/city-hall',
  '/chat/district/info/police',
  '/chat/district/info/settings',
  '/chat/district/info/settings/election',
  '/chat/district/info/settings/recall',
  '/chat/district/info/settings/roles',
  '/chat/district/info/settings/transactions',
]);

/**
 * Экран вкладки «Район»: новости, уведомления и сведения о районе.
 *
 */
@Component({
  selector: 'app-district-tab-view',
  imports: [
    DistrictNewsFeed,
    NotificationSettingsMenu,
    DistrictInfoMenu,
    DefaultTabsSet,
    PullToRefreshDirective,
    SwipeTabsDirective,
    PullToRefreshIndicator,
  ],
  templateUrl: './district-tab-view.html',
  styleUrl: './district-tab-view.scss',
})
export class DistrictTabView {
  readonly tabs: DefaultTabOption[] = [
    { id: 'news', label: 'Новости' },
    { id: 'notifications', label: 'Уведомления' },
    { id: 'info', label: 'О районе' },
  ];

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  /** Активная вкладка района берётся из URL, чтобы deep-link открывал нужный раздел. */
  readonly segment = signal<'news' | 'notifications' | 'info'>(
    this.route.snapshot.data['districtSegment'] ?? 'news',
  );
  readonly infoRoute = signal(this.initialInfoRoute());
  readonly refreshing = signal(false);
  readonly pullDistance = signal(0);
  readonly infoRouteQueryParams = computed(() => ({
    districtInfoRoute: this.infoRoute(),
  }));
  private readonly notificationsMenu = viewChild(NotificationSettingsMenu);
  private refreshFinishTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.segment.set(data['districtSegment'] ?? 'news');
    });
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const infoRoute = params.get('districtInfoRoute');
        if (infoRoute && DISTRICT_INFO_ROUTES.has(infoRoute)) {
          this.infoRoute.set(infoRoute);
        }
      });
    this.destroyRef.onDestroy(() => {
      if (this.refreshFinishTimer != null) clearTimeout(this.refreshFinishTimer);
    });
  }

  private initialInfoRoute(): string {
    const currentPath = this.router.url.split(/[?#]/, 1)[0];
    if (DISTRICT_INFO_ROUTES.has(currentPath)) {
      return currentPath;
    }

    const savedRoute = this.route.snapshot.queryParamMap.get('districtInfoRoute');
    return savedRoute && DISTRICT_INFO_ROUTES.has(savedRoute)
      ? savedRoute
      : '/chat/district/info';
  }

  onSegmentChange(segment: string): void {
    switch (segment) {
      case 'news':
        void this.router.navigate(['/chat/district'], { queryParams: this.infoRouteQueryParams() });
        break;
      case 'notifications':
        void this.router.navigate(['/chat/district/notifications'], { queryParams: this.infoRouteQueryParams() });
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

  onPullDistanceChange(distance: number): void {
    this.pullDistance.set(distance);
  }

  onRefreshRequested(): void {
    if (this.segment() === 'info' || this.refreshing()) return;

    const menu = this.segment() === 'notifications' ? this.notificationsMenu() : undefined;
    if (menu?.loading()) return;

    const startedAt = Date.now();
    this.refreshing.set(true);
    if (menu) {
      menu.load(() => this.finishRefresh(startedAt));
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