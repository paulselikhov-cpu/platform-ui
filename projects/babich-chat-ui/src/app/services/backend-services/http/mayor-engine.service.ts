import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MayorEngineOverview } from '../../../models/city/mayor-engine.interface';

@Injectable({ providedIn: 'root' })
export class MayorEngineService {
  private readonly http = inject(HttpClient);

  getOverview(cityId: number): Observable<MayorEngineOverview> {
    return this.http.get<MayorEngineOverview>(`/api/cities/${cityId}/mayor-engine`);
  }

  levelUp(cityId: number, targetLevel: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/cities/${cityId}/mayor-engine/level-up/${targetLevel}`,
      null,
    );
  }

  collectTaxes(cityId: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/cities/${cityId}/mayor-engine/daily-actions/collect-taxes`,
      null,
    );
  }

  distributeBread(cityId: number): Observable<MayorEngineOverview> {
    return this.http.post<MayorEngineOverview>(
      `/api/cities/${cityId}/mayor-engine/daily-actions/distribute-bread`,
      null,
    );
  }
}
