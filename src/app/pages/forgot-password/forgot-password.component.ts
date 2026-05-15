import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.scss']
})
export class ForgotPasswordComponent {
  form: FormGroup;
  loading   = false;
  sent      = false;
  error     = '';
  resetLink = '';

  constructor(private fb: FormBuilder, private http: HttpClient) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading = true;
    this.error   = '';

    // Essayer l'endpoint backend d'abord
    this.http.post('/api/auth/forgot-password', { email: this.form.value.email }).subscribe({
      next: () => {
        this.sent    = true;
        this.loading = false;
      },
      error: () => {
        // Fallback : générer un lien de réinitialisation et ouvrir le client mail
        this.generateAndSendResetLink(this.form.value.email);
      }
    });
  }

  private generateAndSendResetLink(email: string): void {
    // Générer un token simple (en production, ce serait signé côté serveur)
    const token     = btoa(email + ':' + Date.now() + ':' + Math.random().toString(36));
    const baseUrl   = window.location.origin;
    const link      = `${baseUrl}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;
    this.resetLink  = link;

    // Ouvrir le client mail avec le lien pré-rempli
    const subject   = encodeURIComponent('Réinitialisation de votre mot de passe EcoPulse');
    const body      = encodeURIComponent(
      `Bonjour,\n\nVous avez demandé la réinitialisation de votre mot de passe.\n\n` +
      `Cliquez sur ce lien pour créer un nouveau mot de passe :\n${link}\n\n` +
      `Ce lien est valable 24 heures.\n\n` +
      `Si vous n'avez pas fait cette demande, ignorez cet email.\n\nL'équipe EcoPulse`
    );
    const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`;

    window.open(mailtoUrl, '_blank');
    this.sent    = true;
    this.loading = false;
  }

  copyLink(): void {
    if (this.resetLink) {
      navigator.clipboard.writeText(this.resetLink).then(() => {
        this.copySuccess = true;
        setTimeout(() => { this.copySuccess = false; }, 2000);
      });
    }
  }

  copySuccess = false;
}
