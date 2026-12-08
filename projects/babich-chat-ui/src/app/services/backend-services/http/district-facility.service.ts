import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  DistrictExpansionOverview,
  ShopDirectorCandidate,
} from '../../../models/district/district-facility.interface';

@Injectable({ providedIn: 'root' })
export class DistrictFacilityService {
  private readonly http = inject(HttpClient);

  getOverview(districtId: number): Observable<DistrictExpansionOverview> {
    return this.http.get<DistrictExpansionOverview>(
      `/api/districts/${districtId}/facilities`,
    );
  }

  purchase(
    districtId: number,
    facilityCode: 'SHOP' | 'WAREHOUSE',
  ): Observable<DistrictExpansionOverview> {
    return this.http.post<DistrictExpansionOverview>(
      `/api/districts/${districtId}/facilities/${facilityCode}/purchase`,
      null,
    );
  }

  assignDirector(
    districtId: number,
    facilityCode: 'SHOP' | 'WAREHOUSE',
    characterId: number,
  ): Observable<DistrictExpansionOverview> {
    return this.http.put<DistrictExpansionOverview>(
      `/api/districts/${districtId}/facilities/${facilityCode}/director`,
      { characterId },
    );
  }

  getDirectorCandidates(
    districtId: number,
    facilityCode: 'SHOP' | 'WAREHOUSE',
    namePrefix: string,
  ): Observable<ShopDirectorCandidate[]> {
    const params = new HttpParams().set('namePrefix', namePrefix);
    return this.http.get<ShopDirectorCandidate[]>(
      `/api/districts/${districtId}/facilities/${facilityCode}/director-candidates`,
      { params },
    );
  }
}
