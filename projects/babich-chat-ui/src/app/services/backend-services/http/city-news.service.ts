import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { CityNewsItem } from '../../../models/city/city-news.interface';

@Injectable({ providedIn: 'root' })
export class CityNewsService {
  private readonly http = inject(HttpClient);
  private readonly publishedSubject = new Subject<CityNewsItem>();
  readonly published$ = this.publishedSubject.asObservable();

  getNews(cityId: number): Observable<CityNewsItem[]> {
    return this.http.get<CityNewsItem[]>(`/api/cities/${cityId}/news`);
  }

  publish(cityId: number, content: string): Observable<CityNewsItem> {
    return this.http
      .post<CityNewsItem>(
        `/api/cities/${cityId}/mayor-engine/daily-actions/publish-news`,
        { content },
      )
      .pipe(tap((item) => this.publishedSubject.next(item)));
  }
}
