import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { TokenService } from './token.service';

export interface LoginRequest    { email: string; password: string; }
export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  companyName: string;
  address?: string;
  phone?: string;
}
export interface AuthResponse { token: string; }

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly BASE = '/api/auth';

  constructor(
    private http:   HttpClient,
    private token:  TokenService,
    private router: Router
  ) {}

  // FIX: tap() sauvegarde UNIQUEMENT le token
  // La navigation est gérée par chaque component (évite la double navigation)
  login(req: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.BASE}/login`, req).pipe(
      tap(res => this.token.save(res.token))
    );
  }

  register(req: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.BASE}/register`, req).pipe(
      tap(res => this.token.save(res.token))
    );
  }

  logout(): void {
    this.token.remove();
    this.router.navigate(['/login']);
  }

  isLoggedIn(): boolean { return this.token.isLoggedIn(); }
  isAdmin():    boolean { return this.token.isAdmin();    }
}
