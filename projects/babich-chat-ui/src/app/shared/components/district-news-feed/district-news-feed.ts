import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, switchMap } from 'rxjs';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { DistrictNewsService } from '../../../services/backend-services/http/district-news.service';
import { DistrictNewsItem } from '../../../models/district/district-news.interface';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultCard } from '../../default-components/default-card/default-card';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { CIVIC_ROLE_LABELS } from '../../utils/civic-role-labels';

/**
 * Лента новостей района.
 */
@Component({
  selector: 'app-district-news-feed',
  templateUrl: './district-news-feed.html',
  styleUrl: './district-news-feed.scss',
  imports: [DefaultList, DefaultCard, DefaultButtonComponent],
})
export class DistrictNewsFeed {
  readonly civicRoleLabels = CIVIC_ROLE_LABELS;
  readonly news = signal<DistrictNewsItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  private readonly currentUser = inject(CurrentChatUserService);
  private readonly districtNews = inject(DistrictNewsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshRequests = new Subject<(() => void) | undefined>();

  constructor() {
    this.refreshRequests.pipe(
      switchMap((onLoaded) => {
        const districtId = this.currentUser.currentChatUser()?.districtId;
        if (!districtId) {
          this.news.set([]);
          this.loading.set(false);
          onLoaded?.();
          return EMPTY;
        }

        this.loading.set(true);
        this.error.set(null);
        return this.districtNews.getNews(districtId).pipe(
          catchError((error: HttpErrorResponse) => {
            this.error.set(error.error?.message ?? 'Не удалось загрузить новости района');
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

    this.districtNews.published$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((item) => {
        if (item.districtId === this.currentUser.currentChatUser()?.districtId) {
          this.news.update((items) => [item, ...items.filter((existing) => existing.id !== item.id)]);
        }
      });

    effect(() => {
      this.currentUser.currentChatUser()?.districtId;
      this.load();
    });
  }

  load(onLoaded?: () => void): void {
    this.refreshRequests.next(onLoaded);
  }
}