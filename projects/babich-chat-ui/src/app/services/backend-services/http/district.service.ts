import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { District } from '../../../models/district/district.interface';
import { ILocation } from '../../../models/location/location.interface';
import { DistrictSettings } from '../../../models/district/district-settings.interface';
import {
  DistrictTransactionFilters,
  DistrictTransactionsPage,
} from '../../../models/district/district-transaction.interface';

/**
 * Сервис для работы с API районов и их системных локаций.
 */
@Injectable({
  providedIn: 'root'
})
export class DistrictService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/districts');
  private readonly districtNames = new Map<number, string>();

  getCachedDistrictName(id: number | null): string | null {
    return id == null ? null : this.districtNames.get(id) ?? null;
  }

  /**
   * Получить список всех районов
   */
  getAllDistricts(characterId?: number): Observable<District[]> {
    const options = characterId == null ? {} : { params: { characterId: characterId.toString() } };
    return this.http.get<District[]>(this.baseUrl(), options);
  }

  /**
   * Получить район по ID со списком его системных локаций
   */
  getDistrictById(id: number, characterId?: number): Observable<District> {
    const options = characterId == null ? {} : { params: { characterId: characterId.toString() } };
    return this.http.get<District>(`${this.baseUrl()}/${id}`, options).pipe(
      tap((district) => this.districtNames.set(id, district.name)),
    );
  }

  /**
   * Получить только системные локации конкретного района
   */
  getSystemLocations(districtId: number, characterId: number): Observable<ILocation[]> {
    return this.http.get<ILocation[]>(`${this.baseUrl()}/${districtId}/system-locations`, {
      params: { characterId: characterId.toString() }
    });
  }

  /** Получить настройки района (админская панель). */
  getSettings(districtId: number): Observable<DistrictSettings> {
    return this.http.get<DistrictSettings>(`${this.baseUrl()}/${districtId}/settings`);
  }

  /** Обновить настройки района (админская панель). */
  updateSettings(districtId: number, body: DistrictSettings): Observable<DistrictSettings> {
    return this.http.put<DistrictSettings>(`${this.baseUrl()}/${districtId}/settings`, body);
  }

  /** Получить страницу аудита изменений баланса района. */
  getTransactions(
    districtId: number,
    characterId: number,
    filters: DistrictTransactionFilters,
  ): Observable<DistrictTransactionsPage> {
    let params = new HttpParams()
      .set('characterId', characterId)
      .set('page', filters.page)
      .set('size', filters.size);
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);
    if (filters.characterQuery) params = params.set('characterQuery', filters.characterQuery);
    if (filters.resourceType) params = params.set('resourceType', filters.resourceType);
    if (filters.reason) params = params.set('reason', filters.reason);
    if (filters.direction) params = params.set('direction', filters.direction);
    if (filters.relatedEntityId != null) {
      params = params.set('relatedEntityId', filters.relatedEntityId);
    }

    return this.http.get<DistrictTransactionsPage>(
      `${this.baseUrl()}/${districtId}/transactions`,
      { params },
    );
  }
}
