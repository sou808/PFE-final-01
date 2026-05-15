import {
  Component,
  AfterViewInit,
  OnDestroy,
  OnInit
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { TokenService } from '../../core/services/token.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit, AfterViewInit, OnDestroy {

  form: FormGroup;
  loading     = false;
  error       = '';
  sessionInfo = '';

  private animFrame: number | null = null;
  private statsTimers: ReturnType<typeof setInterval>[] = [];

  constructor(
    private fb:           FormBuilder,
    private authService:  AuthService,
    private router:       Router,
    private tokenService: TokenService,
    private route:        ActivatedRoute
  ) {
    this.form = this.fb.group({
      email:    ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    // Le guestGuard redirige deja si connecte — pas de double verification ici.
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'session_expired') {
      this.sessionInfo = 'Votre session a expire. Veuillez vous reconnecter.';
    } else if (reason === 'unauthorized') {
      this.sessionInfo = 'Acces refuse. Veuillez vous authentifier.';
    }
  }

  ngAfterViewInit(): void {
    this.initParticles();
    this.animateCounters();
  }

  ngOnDestroy(): void {
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    this.statsTimers.forEach(t => clearInterval(t));
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading = true;
    this.error   = '';

    this.authService.login(this.form.value).subscribe({
      next: () => {
        this.loading = false;
        this.redirectByRole();
      },
      error: (err: any) => {
        this.error   = err?.error?.error || err?.error?.message || 'Email ou mot de passe incorrect.';
        this.loading = false;
      }
    });
  }

  private redirectByRole(): void {
    const target = this.tokenService.isAdmin() ? '/admin' : '/dashboard';
    this.router.navigate([target]).then(ok => {
      if (!ok) { window.location.href = target; }
    });
  }

  private animateCounters(): void {
    const targets: Array<{ id: string; target: number; suffix: string; duration: number }> = [
      { id: 'lv-companies', target: 1240, suffix: '',  duration: 1800 },
      { id: 'lv-bilans',    target: 8500, suffix: '',  duration: 2000 },
      { id: 'lv-reduction', target: 30,   suffix: '%', duration: 1600 },
    ];
    targets.forEach(item => {
      const el = document.getElementById(item.id);
      if (!el) { return; }
      let start: number | null = null;
      const step = (ts: number) => {
        if (!start) { start = ts; }
        const progress = Math.min((ts - start) / item.duration, 1);
        const ease     = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(item.target * ease).toLocaleString('fr-FR') + item.suffix;
        if (progress < 1) { requestAnimationFrame(step); }
      };
      requestAnimationFrame(step);
    });
  }

  private initParticles(): void {
    const canvas = document.getElementById('particleCanvas') as HTMLCanvasElement;
    if (!canvas) { return; }
    const ctx = canvas.getContext('2d');
    if (!ctx) { return; }

    let W = 0;
    let H = 0;
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      W = canvas.width  = rect?.width  ?? window.innerWidth / 2;
      H = canvas.height = rect?.height ?? window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const pts: Array<{ x: number; y: number; vx: number; vy: number; r: number }> =
      Array.from({ length: 55 }, () => ({
        x:  Math.random() * W,
        y:  Math.random() * H,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r:  Math.random() * 1.8 + 0.4,
      }));

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      pts.forEach(p => {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y + p.vy + H) % H;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(47,232,138,0.35)';
        ctx.fill();
      });
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d  = Math.sqrt(dx * dx + dy * dy);
          if (d < 110) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.strokeStyle = 'rgba(47,232,138,' + String(0.12 * (1 - d / 110)) + ')';
            ctx.lineWidth   = 0.5;
            ctx.stroke();
          }
        }
      }
      this.animFrame = requestAnimationFrame(draw);
    };
    draw();
  }
}
