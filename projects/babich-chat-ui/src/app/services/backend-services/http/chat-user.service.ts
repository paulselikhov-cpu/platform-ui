import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';
import { IChatUser } from '../../../models/chatUser/chatUser.interface';

export interface CreateChatUserRequest {
  characterName: string;
  cityId: number;
  gender?: string;
  weight?: number;
  height?: number;
  badHabits?: string;
  avatarUrl?: string;
}

export interface CityMayor {
  characterId: number;
  characterName: string;
}

@Injectable({ providedIn: 'root' })
export class ChatUserService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/chat/users')

  /**
   * Получить персонажа пользователя в конкретном городе.
   * GET /api/chat/users/{userId}/characters?cityId={cityId}
   * Бэкенд отвечает 204 No Content, если персонаж ещё не создан — Angular
   * отдаёт такой ответ как null, а не ошибку (404 здесь не используется).
   * catchError — страховка на случай реальных ошибок (сеть/403/5xx):
   * вызывающие (sidebar, city-select) рассчитывают на null, а не на исключение.
   */
  getChatUserByUserIdAndCity(userId: number, cityId: number): Observable<IChatUser | null> {
    return this.http.get<IChatUser>(`${this.baseUrl()}/${userId}/characters`, {
      params: { cityId: cityId.toString() }
    }).pipe(
      catchError(() => of(null))
    );
  }

  /**
   * Получить персонажа по его id (PK самого ChatUser)
   */
  getChatUserById(id: number, characterId: number): Observable<IChatUser | null> {
    return this.http.get<IChatUser>(`${this.baseUrl()}/${id}`, {
      params: { characterId: characterId.toString() }
    }).pipe(
      catchError(() => of(null))
    );
  }

  /**
   * Создать персонажа для пользователя в указанном городе
   * POST /api/chat/users/{userId}/characters
   */
  createChatUser(userId: number, request: CreateChatUserRequest): Observable<IChatUser> {
    return this.http.post<IChatUser>(`${this.baseUrl()}/${userId}/characters`, request);
  }

  getChatUserLevel(userId: number) {
    return this.http.get<number>(`${this.baseUrl()}/${userId}/level`).pipe(
      catchError(() => of(null))
    );
  }

  /**
   * Порог XP следующего уровня (для прогресс-бара XP).
   * GET /api/chat/users/{id}/xp-threshold
   */
  getXpThreshold(characterId: number) {
    return this.http.get<number>(`${this.baseUrl()}/${characterId}/xp-threshold`).pipe(
      catchError(() => of(null))
    );
  }

  /**
   * Список персонажей города — админская таблица. Только ADMIN.
   * GET /api/chat/users/city/{cityId}
   */
  getCityCharacters(cityId: number): Observable<IChatUser[]> {
    return this.http.get<IChatUser[]>(`${this.baseUrl()}/city/${cityId}`);
  }

  getCityMayor(cityId: number, characterId: number): Observable<CityMayor | null> {
    return this.http.get<CityMayor>(`${this.baseUrl()}/city/${cityId}/mayor`, {
      params: { characterId: characterId.toString() }
    });
  }

  /**
   * Сменить роль персонажа. Только ADMIN; свою роль менять нельзя.
   * PUT /api/chat/users/{characterId}/role
   */
  updateRole(characterId: number, role: string): Observable<IChatUser> {
    return this.http.put<IChatUser>(`${this.baseUrl()}/${characterId}/role`, { role });
  }

  /**
   * Обновить поля персонажа (роли, профессия, монеты, энергия, рейтинг).
   * Только ADMIN. null — не менять поле.
   * PUT /api/chat/users/{characterId}/settings
   */
  updateCharacterSettings(
    characterId: number,
    body: Partial<Pick<IChatUser, 'role' | 'civicRole' | 'profession' | 'coinBalance' | 'energy' | 'rating' | 'xpUser'>>,
  ): Observable<IChatUser> {
    return this.http.put<IChatUser>(`${this.baseUrl()}/${characterId}/settings`, body);
  }
}