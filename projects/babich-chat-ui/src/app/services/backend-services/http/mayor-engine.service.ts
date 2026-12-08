import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MayorEngineOverview } from '../../../models/district/mayor-engine.interface';

@Injectable({ providedIn: 'root' })
export class MayorEngineService {
  private readonly http = inject(HttpClient);

  getOverview(districtId: number): Observable<MayorEngineOverview> {
    return this.http.get<MayorEngineOverview>(`/api/districts/${districtId}/mayor-engine`);
  }

  levelUp(districtId: number, targetLevel: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/districts/${districtId}/mayor-engine/level-up/${targetLevel}`,
      null,
    );
  }

  collectTaxes(districtId: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/districts/${districtId}/mayor-engine/daily-actions/collect-taxes`,
      null,
    );
  }

  distributeBread(districtId: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/districts/${districtId}/mayor-engine/daily-actions/distribute-bread`,
      null,
    );
  }
}
