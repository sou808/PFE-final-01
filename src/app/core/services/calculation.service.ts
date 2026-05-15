import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface CalculationRequest {
  sectorId: number;
  equipmentId: number;
  quantity: number;
  selectedScopes: number[];
  inputs: Record<string, number>;
}

export interface CalculationResult {
  id: number;
  sectorName: string;
  equipmentName: string;
  equipmentCategory?: string;
  quantity: number;
  scope1: number;
  scope2: number;
  scope3: number;
  total: number;
  calculatedAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface UserStats {
  totalCalcs: number;
  totalCO2: number;
  scope1: number;
  scope2: number;
  scope3: number;
  topSector: string;
  topEquipment: string;
}

function mapResult(r: any): CalculationResult {
  return {
    id:               r.id,
    sectorName:       r.sectorName       ?? r.sector?.name ?? '—',
    equipmentName:    r.equipmentName    ?? '—',
    equipmentCategory:r.equipmentCategory,
    quantity:         r.quantity         ?? 1,
    scope1:           r.scope1           ?? r.scope1Value  ?? 0,
    scope2:           r.scope2           ?? r.scope2Value  ?? 0,
    scope3:           r.scope3           ?? r.scope3Value  ?? 0,
    total:            r.total            ?? r.totalValue   ?? 0,
    calculatedAt:     r.calculatedAt     ?? '',
  };
}

@Injectable({ providedIn: 'root' })
export class CalculationService {

  private readonly BASE = '/api/calculations';

  constructor(private http: HttpClient) {}

  calculate(req: CalculationRequest): Observable<CalculationResult> {
    return this.http.post<any>(this.BASE, req).pipe(map(mapResult));
  }

  getHistory(page = 0, size = 20): Observable<PageResponse<CalculationResult>> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return this.http.get<any>(this.BASE, { params }).pipe(
      map(p => ({ ...p, content: (p.content || []).map(mapResult) }))
    );
  }

  getStats(): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.BASE}/stats`);
  }

  deleteCalculation(id: number): Observable<void> {
    return this.http.delete<void>(`${this.BASE}/${id}`);
  }

  clearHistory(): Observable<void> {
    return this.http.delete<void>(this.BASE);
  }

  deleteById(id: number): Observable<void> {
  return this.http.delete<void>(`/api/calculations/${id}`);
}
}
