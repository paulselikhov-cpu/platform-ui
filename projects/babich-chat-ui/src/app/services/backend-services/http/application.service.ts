import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { IApplication } from '../../../models/economy/application.interface';

/** Гражданские заявки персонажа (покупка первой локации, паспорт и т.д.). */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/applications');

  /** Подать заявку на регистрацию паспорта */
  registerPassport(characterId: number): Observable<IApplication> {
    return this.http.post<IApplication>(`${this.baseUrl()}/register-passport`, null, {
      params: { characterId }
    });
  }

  /** Одобрить заявку сотрудником мэрии (ADMIN/MODERATOR). */
  approveApplication(applicationId: number): Observable<IApplication> {
    return this.http.post<IApplication>(`${this.baseUrl()}/${applicationId}/approve`, null);
  }

  /** Отклонить заявку сотрудником мэрии (ADMIN/MODERATOR). */
  rejectApplication(id: number, reason?: string): Observable<IApplication> {
    const base = `${this.baseUrl()}/${id}/reject`;
    if (reason) {
      return this.http.post<IApplication>(base, null, { params: { reason } });
    }
    return this.http.post<IApplication>(base, null);
  }

  /** Получить все мои заявки. */
  getMyApplications(characterId: number): Observable<IApplication[]> {
    return this.http.get<IApplication[]>(`${this.baseUrl()}/my`, { params: { characterId } });
  }

  /** Все гражданские заявки (для модератора/сотрудника мэрии). */
  getAllApplications(characterId: number): Observable<IApplication[]> {
    return this.http.get<IApplication[]>(`${this.baseUrl()}/all`, { params: { characterId } });
  }
}
