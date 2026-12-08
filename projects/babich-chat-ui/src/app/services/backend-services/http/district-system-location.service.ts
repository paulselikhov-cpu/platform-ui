import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SystemLocationCode } from '../../../models/location/location-type.enum';
import {
  DistrictSystemLocationOverview,
  SystemLocationDirectorCandidate,
} from '../../../models/district/district-system-location.interface';

@Injectable({ providedIn: 'root' })
export class DistrictSystemLocationService {
  private readonly http = inject(HttpClient);

  getOverview(districtId: number): Observable<DistrictSystemLocationOverview> {
    return this.http.get<DistrictSystemLocationOverview>(
      `/api/districts/${districtId}/system-locations/management`,
    );
  }

  open(districtId: number, locationCode: SystemLocationCode): Observable<DistrictSystemLocationOverview> {
    return this.http.post<DistrictSystemLocationOverview>(
      `/api/districts/${districtId}/system-locations/management/${locationCode}/open`,
      null,
    );
  }

  assignDirector(
    districtId: number,
    locationCode: SystemLocationCode,
    characterId: number,
  ): Observable<DistrictSystemLocationOverview> {
    return this.http.put<DistrictSystemLocationOverview>(
      `/api/districts/${districtId}/system-locations/management/${locationCode}/director`,
      { characterId },
    );
  }

  getDirectorCandidates(
    districtId: number,
    locationCode: SystemLocationCode,
    namePrefix: string,
  ): Observable<SystemLocationDirectorCandidate[]> {
    const params = new HttpParams().set('namePrefix', namePrefix);
    return this.http.get<SystemLocationDirectorCandidate[]>(
      `/api/districts/${districtId}/system-locations/management/${locationCode}/director-candidates`,
      { params },
    );
  }
}
