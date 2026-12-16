import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { City } from '../../../models/city/city.interface';
import { ILocation } from '../../../models/location/location.interface';
import { CitySettings } from '../../../models/city/city-settings.interface';
import {
  CityTransactionFilters,
  CityTransactionsPage,
} from '../../../models/city/city-transaction.interface';

/**
 * Сервис для работы с API городов и их системных локаций.
 */
@Injectable({
  providedIn: 'root'
})
export class CityService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/cities');
  private readonly cityNames = new Map<number, string>();

  getCachedCityName(id: number | null): string | null {
    return id == null ? null : this.cityNames.get(id) ?? null;
  }

  /**
   * Получить список всех городов
   */
  getAllCities(characterId?: number): Observable<City[]> {
    const options = characterId == null ? {} : { params: { characterId: characterId.toString() } };
    return this.http.get<City[]>(this.baseUrl(), options);
  }

  /**
   * Получить город по ID со списком его системных локаций
   */
  getCityById(id: number, characterId?: number): Observable<City> {
    const options = characterId == null ? {} : { params: { characterId: characterId.toString() } };
    return this.http.get<City>(`${this.baseUrl()}/${id}`, options).pipe(
      tap((city) => this.cityNames.set(id, city.name)),
    );
  }

  /**
   * Получить только системные локации конкретного города
   */
  getSystemLocations(cityId: number, characterId: number): Observable<ILocation[]> {
    return this.http.get<ILocation[]>(`${this.baseUrl()}/${cityId}/system-locations`, {
      params: { characterId: characterId.toString() }
    });
  }

  /** Получить настройки города (админская панель). */
  getSettings(cityId: number): Observable<CitySettings> {
    return this.http.get<CitySettings>(`${this.baseUrl()}/${cityId}/settings`);
  }

  /** Обновить настройки города (админская панель). */
  updateSettings(cityId: number, body: CitySettings): Observable<CitySettings> {
    return this.http.put<CitySettings>(`${this.baseUrl()}/${cityId}/settings`, body);
  }

  /** Получить страницу аудита изменений баланса города. */
  getTransactions(
    cityId: number,
    characterId: number,
    filters: CityTransactionFilters,
  ): Observable<CityTransactionsPage> {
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

    return this.http.get<CityTransactionsPage>(
      `${this.baseUrl()}/${cityId}/transactions`,
      { params },
    );
  }
}
