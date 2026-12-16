import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { INotification } from '../../../models/notification/notification.interface';
import { StompConnectionService } from '../base/stomp-connection.service';

/**
 * REST-доступ к уведомлениям текущего персонажа + live-подписка на его WS-очередь
 * (/user/{username}/exchange/amq.direct/notifications.{characterId}), которую бэкенд шлёт на события
 * выборов/заявок (NotificationEventListener).
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private stomp = inject(StompConnectionService);
  private baseUrl = '/api/notifications';

  /** Живой поток уведомлений выбранного персонажа. */
  liveFor(characterId: number): Observable<INotification> {
    return this.stomp.topic<INotification>(`/user/exchange/amq.direct/notifications.${characterId}`);
  }

  /** Список уведомлений (свежие сверху). */
  list(characterId: number): Observable<INotification[]> {
    return this.http.get<INotification[]>(this.baseUrl, { params: { characterId } });
  }

  unreadCount(characterId: number): Observable<number> {
    return this.http.get<number>(`${this.baseUrl}/unread-count`, { params: { characterId } });
  }

  markRead(id: number, characterId: number): Observable<INotification> {
    return this.http.post<INotification>(`${this.baseUrl}/${id}/read`, null, {
      params: { characterId }
    });
  }

  accept(id: number, characterId: number): Observable<INotification> {
    return this.http.post<INotification>(`${this.baseUrl}/${id}/accept`, null, {
      params: { characterId }
    });
  }

  decline(id: number, characterId: number): Observable<INotification> {
    return this.http.post<INotification>(`${this.baseUrl}/${id}/decline`, null, {
      params: { characterId }
    });
  }
}
