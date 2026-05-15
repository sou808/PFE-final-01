import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ScopeVariable {
  key: string;
  description?: string;
  desc?: string;
}

export interface ScopeDef {
  id: number;
  scopeNumber: number;
  label: string;
  title: string;
  description?: string;
  desc?: string;
  formula: string;
  norm?: string;
  unit: string;
  vars: ScopeVariable[];
  variables?: ScopeVariable[];
}

export interface EquipmentSpec {
  label: string;
  value: string;
  icon?: string;
}

export interface Equipment {
  id: number;
  name: string;
  manufacturer: string;
  family?: string;
  category: string;       // Militaire / Commercial / Affaires / Poids Lourd / Hôpital...
  subcategory?: string;   // Type précis : "Jet léger", "Long courrier"...
  approxNote?: string;
  changedParams?: string[]; // params qui changent vs l'autre type de même catégorie
  specs: EquipmentSpec[];
  presetValues: Record<string, number>;
}

export interface Sector {
  id: number;
  name: string;
  description?: string;
  desc?: string;
  icon: string;
  color: string;
  unitLabel?: string;
  scopes: ScopeDef[];
  equipments: Equipment[];
}

@Injectable({ providedIn: 'root' })
export class SectorService {

  private readonly BASE = '/api/sectors';

  constructor(private http: HttpClient) {}

  getAll(): Observable<Sector[]> {
    return this.http.get<Sector[]>(this.BASE);
  }

  getById(id: number): Observable<Sector> {
    return this.http.get<Sector>(`${this.BASE}/${id}`);
  }

  create(payload: any): Observable<Sector> {
    return this.http.post<Sector>(this.BASE, payload);
  }

  update(id: number, payload: any): Observable<Sector> {
    return this.http.put<Sector>(`${this.BASE}/${id}`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.BASE}/${id}`);
  }

  addEquipment(sectorId: number, payload: any): Observable<Equipment> {
    return this.http.post<Equipment>(`${this.BASE}/${sectorId}/equipments`, payload);
  }

  updateEquipment(eqId: number, payload: any): Observable<Equipment> {
    return this.http.put<Equipment>(`${this.BASE}/equipments/${eqId}`, payload);
  }

  deleteEquipment(eqId: number): Observable<void> {
    return this.http.delete<void>(`${this.BASE}/equipments/${eqId}`);
  }

  /** Retourne les catégories uniques d'un secteur */
  getCategories(sector: Sector): string[] {
    return [...new Set(sector.equipments.map(e => e.category).filter(Boolean))];
  }

  /** Retourne les équipements d'une catégorie donnée */
  getEquipmentsByCategory(sector: Sector, category: string): Equipment[] {
    return sector.equipments.filter(e => e.category === category);
  }
}
