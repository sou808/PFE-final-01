import { Injectable, signal, NgZone } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
  icon: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private _counter = 0;
  toasts = signal<Toast[]>([]);

  constructor(private zone: NgZone) {}

  private show(message: string, type: ToastType, icon: string, duration = 3500): void {
    // setTimeout évite NG0100 (ExpressionChangedAfterItHasBeenCheckedError)
    // en planifiant la mise à jour du signal hors du cycle de détection courant
    setTimeout(() => {
      const id = ++this._counter;
      this.toasts.update(list => [...list, { id, message, type, icon }]);
      setTimeout(() => this.dismiss(id), duration);
    }, 0);
  }

  success(message: string): void { this.show(message, 'success', '✓'); }
  error(message: string): void   { this.show(message, 'error',   '✕', 5000); }
  info(message: string): void    { this.show(message, 'info',    'ℹ'); }
  warning(message: string): void { this.show(message, 'warning', '⚠'); }

  dismiss(id: number): void {
    setTimeout(() => {
      this.toasts.update(list => list.filter(t => t.id !== id));
    }, 0);
  }
}
