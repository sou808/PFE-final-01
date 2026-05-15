import { Injectable } from '@angular/core';
import { jwtDecode } from 'jwt-decode';

@Injectable({ providedIn: 'root' })
export class TokenService {

  private readonly KEY = 'auth_token';

  save(token: string): void {
    // Stocker UNIQUEMENT en sessionStorage — effacé à la fermeture du navigateur/onglet
    sessionStorage.setItem(this.KEY, token);
    // Supprimer tout ancien token en localStorage (migration sécurité)
    localStorage.removeItem(this.KEY);
  }

  get(): string | null {
    // Lire depuis sessionStorage uniquement
    return sessionStorage.getItem(this.KEY);
  }

  remove(): void {
    sessionStorage.removeItem(this.KEY);
    localStorage.removeItem(this.KEY); // nettoyage legacy
  }

  isLoggedIn(): boolean {
    const token = this.get();
    if (!token) return false;
    // Vérifier l'expiration du JWT
    try {
      const decoded: any = jwtDecode(token);
      if (!decoded?.exp) return false;
      // exp est en secondes UNIX — comparer avec now
      return decoded.exp * 1000 > Date.now();
    } catch {
      this.remove(); // token corrompu → supprimer
      return false;
    }
  }

  decode(): any {
    const token = this.get();
    if (!token) return null;
    try { return jwtDecode(token); } catch { return null; }
  }

  getRole(): string {
    const d = this.decode();
    if (!d) return '';
    if (d.role && typeof d.role === 'string') return d.role.replace('ROLE_', '').trim();
    if (Array.isArray(d.roles) && d.roles.length > 0) {
      const r = d.roles[0];
      return (typeof r === 'string' ? r : r?.authority ?? '').replace('ROLE_', '').trim();
    }
    return '';
  }

  isAdmin(): boolean { return this.getRole() === 'ADMIN'; }
  isUser():  boolean { return this.getRole() === 'USER';  }
  getEmail(): string { return this.decode()?.sub || ''; }

  /** Retourne les secondes restantes avant expiration (0 si expiré) */
  secondsUntilExpiry(): number {
    const decoded: any = this.decode();
    if (!decoded?.exp) return 0;
    return Math.max(0, Math.floor(decoded.exp - Date.now() / 1000));
  }
}
