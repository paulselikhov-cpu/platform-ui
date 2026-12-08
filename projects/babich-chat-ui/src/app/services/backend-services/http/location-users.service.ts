import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserPresenceFilter, IPagedResult, ILocationUser } from '../../../models/location-users/location-users.interface';
import { ILocationUnreadSummary } from '../../../models/messages/unread/unread.interface';

@Injectable({ providedIn: 'root' })
export class LocationUsersService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/location-users')

  getLocationUsers(
    locationId: number,
    params: {
      query?: string;
      filter: UserPresenceFilter;
      page: number;
      size: number;
      characterId: number;
    }
  ): Observable<IPagedResult<ILocationUser>> {
    let httpParams = new HttpParams()
      .set('page', params.page)
      .set('size', params.size)
      .set('filter', params.filter)
      .set('characterId', params.characterId);
    if (params.query) httpParams = httpParams.set('query', params.query);

    return this.http.get<IPagedResult<ILocationUser>>(
      `${this.baseUrl()}/${locationId}/users`,
      { params: httpParams }
    );
  }

  /**
  * @not_used
  */
  getOnlineCount(locationId: number, characterId: number): Observable<number> {
    return this.http.get<number>(`${this.baseUrl()}/${locationId}/online-count`, {
      params: { characterId }
    });
  }

  /**
  * @not_used
  */
  getOnlineCharacterIds(locationId: number, characterId: number): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl()}/${locationId}/online-ids`, {
      params: { characterId }
    });
  }

  getUnreadCounts(locationIds: number[], characterId: number): Observable<Record<number, number>> {
    const params = new HttpParams()
      .set('locationIds', locationIds.join(','))
      .set('characterId', characterId);
    return this.http.get<Record<number, number>>(`${this.baseUrl()}/unread-counts`, { params });
  }

  getUnreadSummary(locationId: number, characterId: number): Observable<ILocationUnreadSummary> {
    return this.http.get<ILocationUnreadSummary>(
      `${this.baseUrl()}/${locationId}/unread`,
      { params: { characterId } }
    );
  }

}