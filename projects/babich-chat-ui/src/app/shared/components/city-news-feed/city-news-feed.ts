import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, switchMap } from 'rxjs';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { CityNewsService } from '../../../services/backend-services/http/city-news.service';
import { CityNewsItem } from '../../../models/city/city-news.interface';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultCard } from '../../default-components/default-card/default-card';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { CIVIC_ROLE_LABELS } from '../../utils/civic-role-labels';

/**
 * Лента новостей города.
 */
@Component({
  selector: 'app-city-news-feed',
  templateUrl: './city-news-feed.html',
  styleUrl: './city-news-feed.scss',
  imports: [DefaultList, DefaultCard, DefaultButtonComponent],
})
export class CityNewsFeed {
  readonly civicRoleLabels = CIVIC_ROLE_LABELS;
  readonly news = signal<CityNewsItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly cityNews = inject(CityNewsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshRequests = new Subject<(() => void) | undefined>();

  constructor() {
    this.refreshRequests.pipe(
      switchMap((onLoaded) => {
        const cityId = this.currentUser.currentChatUser()?.cityId;
        if (!cityId) {
          this.news.set([]);
          this.loading.set(false);
          onLoaded?.();
          return EMPTY;
        }

        this.loading.set(true);
        this.error.set(null);
        return this.cityNews.getNews(cityId).pipe(
          catchError((error: HttpErrorResponse) => {
            this.error.set(error.error?.message ?? 'Не удалось загрузить новости города');
            return EMPTY;
          }),
          finalize(() => {
            this.loading.set(false);
            onLoaded?.();
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((items) => this.news.set(items));

    this.cityNews.published$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((item) => {
        if (item.cityId === this.currentUser.currentChatUser()?.cityId) {
          this.news.update((items) => [item, ...items.filter((existing) => existing.id !== item.id)]);
        }
      });

    effect(() => {
      this.currentUser.currentChatUser()?.cityId;
      this.load();
    });
  }

  load(onLoaded?: () => void): void {
    this.refreshRequests.next(onLoaded);
  }
}