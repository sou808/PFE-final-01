// ================================================
// HOME COMPONENT — EcoPulse  (redesign v2)
// home.component.ts
// ================================================

import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {

  // ── State ──────────────────────────────────────────
  isDarkMode = true;
  private chart: Chart | null = null;

  // ── Stats (animated on init) ──────────────────────
  displayedStats = {
    companies: 0,
    bilans: 0,
    reduction: 0,
  };

  private targetStats = {
    companies: 1240,
    bilans: 8500,
    reduction: 30,
  };

  // ── Chart data ────────────────────────────────────
  private emissionData = [120, 90, 100, 80, 70, 60];

  get latestEmission(): number {
    return this.emissionData[this.emissionData.length - 1];
  }

  get reductionVsStart(): number {
    const start = this.emissionData[0];
    const end   = this.latestEmission;
    return Math.round(((start - end) / start) * 100);
  }

  // ── Feature pills ─────────────────────────────────
  featurePills: string[] = [
    'Analyse IA',
    'Suivi temps réel',
    'Rapports auto',
    'ISO 14064',
  ];

  constructor(private router: Router) {}

  // ── Lifecycle ─────────────────────────────────────
  ngOnInit(): void {
    this.applyTheme();
    this.animateStats();
  }

  ngAfterViewInit(): void {
    this.initChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  // ── Theme ─────────────────────────────────────────
  toggleTheme(): void {
    this.isDarkMode = !this.isDarkMode;
    this.applyTheme();
    this.updateChartTheme();
  }

  private applyTheme(): void {
    document.body.classList.toggle('light-mode', !this.isDarkMode);
  }

  // ── Stats counter animation ───────────────────────
  private animateStats(): void {
    const duration = 1800;
    const steps    = 60;
    const interval = duration / steps;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      const progress = this.easeOutCubic(step / steps);

      this.displayedStats = {
        companies: Math.round(this.targetStats.companies * progress),
        bilans:    Math.round(this.targetStats.bilans    * progress),
        reduction: Math.round(this.targetStats.reduction * progress),
      };

      if (step >= steps) {
        this.displayedStats = { ...this.targetStats };
        clearInterval(timer);
      }
    }, interval);
  }

  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  // ── Chart ─────────────────────────────────────────
  private initChart(): void {
    const canvas = document.getElementById('co2Chart') as HTMLCanvasElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { gradientFill, lineColor, gridColor, tickColor } = this.getChartColors(ctx, canvas);

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun'],
        datasets: [
          {
            label: 'CO₂ (t)',
            data: this.emissionData,
            tension: 0.45,
            fill: true,
            backgroundColor: gradientFill,
            borderColor: lineColor,
            borderWidth: 2,
            pointBackgroundColor: lineColor,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBorderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#101e17',
            borderColor: 'rgba(48,232,142,0.2)',
            borderWidth: 1,
            titleColor: '#6a9478',
            bodyColor: '#eaf4ee',
            bodyFont: { family: 'Syne', size: 13 },
            padding: 10,
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y} t CO₂`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              font: { family: 'Syne', size: 10 },
            },
            border: { display: false },
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              font: { family: 'Syne', size: 10 },
              callback: (value) => `${value}t`,
            },
            border: { display: false },
          },
        },
        interaction: {
          mode: 'index',
          intersect: false,
        },
        animation: {
          duration: 1200,
          easing: 'easeOutCubic',
        },
      },
    });
  }

  private getChartColors(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
    const isDark = this.isDarkMode;
    const h      = canvas.offsetHeight || 160;

    const gradientFill = ctx.createLinearGradient(0, 0, 0, h);
    gradientFill.addColorStop(0, 'rgba(48,232,142,0.22)');
    gradientFill.addColorStop(1, 'rgba(48,232,142,0)');

    return {
      gradientFill,
      lineColor: '#30e88e',
      gridColor:  isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)',
      tickColor:  isDark ? '#6a9478' : '#3a6b4c',
    };
  }

  private updateChartTheme(): void {
    if (!this.chart) return;
    const canvas = document.getElementById('co2Chart') as HTMLCanvasElement;
    const ctx    = canvas?.getContext('2d');
    if (!ctx) return;

    const { gradientFill, gridColor, tickColor } = this.getChartColors(ctx, canvas);

    const dataset = this.chart.data.datasets[0];
    dataset.backgroundColor = gradientFill;

    const xScale = this.chart.options.scales?.['x'];
    const yScale = this.chart.options.scales?.['y'];

    if (xScale?.grid)  xScale.grid.color  = gridColor;
    if (xScale?.ticks) (xScale.ticks as any).color = tickColor;
    if (yScale?.grid)  yScale.grid.color  = gridColor;
    if (yScale?.ticks) (yScale.ticks as any).color = tickColor;

    this.chart.update();
  }

  // ── Navigation ────────────────────────────────────
  goToRegister(): void {
    this.router.navigate(['/register']);
  }

  watchDemo(): void {
    console.log('→ Open demo');
  }
}