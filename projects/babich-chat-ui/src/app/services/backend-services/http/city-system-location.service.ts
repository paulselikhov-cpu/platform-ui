import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SystemLocationCode } from '../../../models/location/location-type.enum';
import {
  CitySystemLocationOverview,
  SystemLocationDirectorCandidate,
} from '../../../models/city/city-system-location.interface';

@Injectable({ providedIn: 'root' })
export class CitySystemLocationService {
  private readonly http = inject(HttpClient);

  getOverview(cityId: number): Observable<CitySystemLocationOverview> {
    return this.http.get<CitySystemLocationOverview>(
      `/api/cities/${cityId}/system-locations/management`,
    );
  }

  open(cityId: number, locationCode: SystemLocationCode): Observable<CitySystemLocationOverview> {
    return this.http.post<CitySystemLocationOverview>(
      `/api/cities/${cityId}/system-locations/management/${locationCode}/open`,
      null,
    );
  }

  assignDirector(
    cityId: number,
    locationCode: SystemLocationCode,
    characterId: number,
  ): Observable<CitySystemLocationOverview> {
    return this.http.put<CitySystemLocationOverview>(
      `/api/cities/${cityId}/system-locations/management/${locationCode}/director`,
      { characterId },
    );
  }

  getDirectorCandidates(
    cityId: number,
    locationCode: SystemLocationCode,
    namePrefix: string,
  ): Observable<SystemLocationDirectorCandidate[]> {
    const params = new HttpParams().set('namePrefix', namePrefix);
    return this.http.get<SystemLocationDirectorCandidate[]>(
      `/api/cities/${cityId}/system-locations/management/${locationCode}/director-candidates`,
      { params },
    );
  }
}
