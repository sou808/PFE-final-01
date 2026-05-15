import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-portal" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast toast--{{ toast.type }}" role="alert">
          <span class="toast-icon">{{ toast.icon }}</span>
          <span class="toast-msg">{{ toast.message }}</span>
          <button class="toast-close" (click)="toastService.dismiss(toast.id)" aria-label="Fermer">×</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-portal {
      position: fixed;
      top: 24px;
      right: 24px;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 280px;
      max-width: 420px;
      padding: 13px 16px;
      border-radius: 12px;
      font-size: 0.875rem;
      font-weight: 500;
      pointer-events: all;
      box-shadow: 0 8px 32px rgba(0,0,0,.18), 0 2px 8px rgba(0,0,0,.12);
      animation: toast-in .25s cubic-bezier(.34,1.56,.64,1) both;
      backdrop-filter: blur(12px);
    }
    @keyframes toast-in {
      from { opacity:0; transform: translateX(40px) scale(.92); }
      to   { opacity:1; transform: translateX(0) scale(1); }
    }
    .toast--success { background: #0d2b1a; border: 1px solid #1a5c37; color: #2fe88a; }
    .toast--error   { background: #2b0d0d; border: 1px solid #8b1a1a; color: #ff6b6b; }
    .toast--info    { background: #0d1f2b; border: 1px solid #1a4a6b; color: #6bb8ff; }
    .toast--warning { background: #2b200d; border: 1px solid #6b4a1a; color: #ffb86b; }
    .toast-icon { font-size: 1rem; flex-shrink: 0; }
    .toast-msg  { flex: 1; line-height: 1.4; }
    .toast-close {
      background: none; border: none; cursor: pointer;
      color: inherit; opacity: .6; font-size: 1.1rem; line-height: 1;
      padding: 0 2px; transition: opacity .15s;
    }
    .toast-close:hover { opacity: 1; }
  `]
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
}
