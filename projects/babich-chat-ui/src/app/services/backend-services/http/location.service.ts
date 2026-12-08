import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ILocation, ILocationTemplate, ICreateLocationRequest, IRoom } from '../../../models/location/location.interface';
import type { IDistrictLocationAdmin } from '../../../models/location/district-location-admin.interface';

@Injectable({ providedIn: 'root' })
export class LocationService {
  private http = inject(HttpClient);
  private baseUrl = signal('/api/locations')

  getPublicLocations(characterId: number): Observable<ILocation[]> {
    return this.http.get<ILocation[]>(this.baseUrl(), {
      params: { characterId: characterId.toString(), cacheBust: Date.now().toString() }
    });
  }

  getMyLocations(characterId: number): Observable<ILocation[]> {
    return this.http.get<ILocation[]>(`${this.baseUrl()}/my/${characterId}`);
  }

  getTemplates(): Observable<ILocationTemplate[]> {
    return this.http.get<ILocationTemplate[]>('/api/location-templates');
  }

  createLocation(request: ICreateLocationRequest): Observable<ILocation> {
    return this.http.post<ILocation>(this.baseUrl(), request);
  }

  joinLocation(inviteCode: string, characterId: number): Observable<any> {
    return this.http.post(`${this.baseUrl()}/join/${inviteCode}?characterId=${characterId}`, {});
  }

  getRooms(locationId: number, characterId: number): Observable<IRoom[]> {
    return this.http.get<IRoom[]>(`${this.baseUrl()}/${locationId}/rooms`, {
      params: { characterId: characterId.toString() }
    });
  }

  /**
   * Локация по CODE с проверкой доступа (переход /chat/location/:code/...).
   *
   * Это основной способ входа в локацию: URL адресует её code'ом, потому что
   * code читаемый («LENIN_SQUARE», а не «2») и уникален в пределах района.
   * Район определяет бэк — из персонажа, поэтому в запросе его нет.
   *
   * 403 (приватная, не member) и 404 (нет локации с таким кодом в районе)
   * обрабатываются вызывающей стороной.
   */
  getLocationByCode(code: string, characterId: number): Observable<ILocation> {
    return this.http.get<ILocation>(`${this.baseUrl()}/by-code/${encodeURIComponent(code)}`, {
      params: { characterId: characterId.toString() }
    });
  }

  /**
   * Локация по внутреннему id — для операций вглубь (комнаты, участники),
   * где URL не участвует.
   */
  getLocation(locationId: number, characterId: number): Observable<ILocation> {
    return this.http.get<ILocation>(`${this.baseUrl()}/${locationId}`, {
      params: { characterId: characterId.toString() }
    });
  }

  getDistrictLocations(districtId: number): Observable<IDistrictLocationAdmin[]> {
    return this.http.get<IDistrictLocationAdmin[]>(`${this.baseUrl()}/district/${districtId}`);
  }

  updateDistrictLocationXp(
    districtId: number,
    locationId: number,
    xpLocation: number,
  ): Observable<IDistrictLocationAdmin> {
    return this.http.put<IDistrictLocationAdmin>(
      `${this.baseUrl()}/district/${districtId}/${locationId}/xp`,
      { xpLocation },
    );
  }

  updateDistrictLocationWalletBalance(
    districtId: number,
    locationId: number,
    walletBalance: number,
  ): Observable<IDistrictLocationAdmin> {
    return this.http.put<IDistrictLocationAdmin>(
      `${this.baseUrl()}/district/${districtId}/${locationId}/wallet-balance`,
      { walletBalance },
    );
  }

  leaveLocation(locationId: number, characterId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl()}/${locationId}/leave?characterId=${characterId}`
    );
  }

  deleteLocation(locationId: number, characterId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl()}/${locationId}?characterId=${characterId}`
    );
  }
}