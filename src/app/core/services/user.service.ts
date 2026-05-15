import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface User {
  id: number;
  name: string;
  emailContact: string;
  role: string;
  address?: string;
  phone?: string;
  companyName?: string;
}

@Injectable({ providedIn: 'root' })
export class UserService {

  private readonly USERS = '/api/users';

  constructor(private http: HttpClient) {}

  getMe(): Observable<User> {
    return this.http.get<User>(`${this.USERS}/me`);
  }

  getAll(): Observable<User[]> {
    return this.http.get<User[]>(this.USERS);
  }

  getById(id: number): Observable<User> {
    return this.http.get<User>(`${this.USERS}/${id}`);
  }

  create(payload: {
    name: string;
    email: string;
    password: string;
    companyName?: string;
    address?: string;
    phone?: string;
  }): Observable<any> {
    return this.http.post(`${this.USERS}`, payload);
  }

  update(id: number, data: any): Observable<User> {
    return this.http.put<User>(`${this.USERS}/${id}`, data);
  }

  changeRole(id: number, role: string): Observable<User> {
    return this.http.patch<User>(`${this.USERS}/${id}/role`, { role });
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.USERS}/${id}`, { responseType: 'text' });
  }
}