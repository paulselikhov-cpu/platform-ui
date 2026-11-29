import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { District } from '../../../models/district/district.interface';
import { ILocation } from '../../../models/location/location.interface';
import { DistrictSettings } from '../../../models/district/district-settings.interface';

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
  getAllDistricts(): Observable<District[]> {
    return this.http.get<District[]>(this.baseUrl());
  }

  /**
   * Получить район по ID со списком его системных локаций
   */
  getDistrictById(id: number): Observable<District> {
    return this.http.get<District>(`${this.baseUrl()}/${id}`).pipe(
      tap((district) => this.districtNames.set(id, district.name)),
    );
  }

  /**
   * Получить только системные локации конкретного района
   */
  getSystemLocations(districtId: number): Observable<ILocation[]> {
    return this.http.get<ILocation[]>(`${this.baseUrl()}/${districtId}/system-locations`);
  }

  /** Получить настройки района (админская панель). */
  getSettings(districtId: number): Observable<DistrictSettings> {
    return this.http.get<DistrictSettings>(`${this.baseUrl()}/${districtId}/settings`);
  }

  /** Обновить настройки района (админская панель). */
  updateSettings(districtId: number, body: DistrictSettings): Observable<DistrictSettings> {
    return this.http.put<DistrictSettings>(`${this.baseUrl()}/${districtId}/settings`, body);
  }
}
