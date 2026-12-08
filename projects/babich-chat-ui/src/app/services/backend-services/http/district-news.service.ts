import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DistrictNewsItem } from '../../../models/district/district-news.interface';

@Injectable({ providedIn: 'root' })
export class DistrictNewsService {
  private readonly http = inject(HttpClient);
  private readonly publishedSubject = new Subject<DistrictNewsItem>();
  readonly published$ = this.publishedSubject.asObservable();

  getNews(districtId: number): Observable<DistrictNewsItem[]> {
    return this.http.get<DistrictNewsItem[]>(`/api/districts/${districtId}/news`);
  }

  publish(districtId: number, content: string): Observable<DistrictNewsItem> {
    return this.http
      .post<DistrictNewsItem>(
        `/api/districts/${districtId}/mayor-engine/daily-actions/publish-news`,
        { content },
      )
      .pipe(tap((item) => this.publishedSubject.next(item)));
  }
}
