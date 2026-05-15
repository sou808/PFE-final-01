import { Component, OnInit, OnDestroy, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { TokenService } from '../../core/services/token.service';
import { UserService, User } from '../../core/services/user.service';
import { SectorService, Sector, Equipment, ScopeVariable, ScopeDef } from '../../core/services/sector.service';
import { CalculationService, CalculationResult, CalculationRequest } from '../../core/services/calculation.service';

export type CarbonZone = 'green' | 'yellow' | 'red';

interface ZoneThreshold { green: number; yellow: number; }
interface EquipmentThreshold {
  s1: ZoneThreshold;
  s2: ZoneThreshold;
  s3: ZoneThreshold;
  total: ZoneThreshold;
  scopes: { name: string; green: number; yellow: number }[];
}

const CARBON_THRESHOLDS: Record<string, EquipmentThreshold> = {
  'Rafale F3-R': {
    s1: { green: 2000, yellow: 5000 },
    s2: { green: 0.5, yellow: 2 },
    s3: { green: 400, yellow: 1000 },
    total: { green: 2500, yellow: 6000 },
    scopes: [
      { name: 'S1 — Vol', green: 2000, yellow: 5000 },
      { name: 'S2 — Sol', green: 0.5, yellow: 2 },
      { name: 'S3 — Amont', green: 400, yellow: 1000 }
    ]
  },
  'Airbus A320neo': {
    s1: { green: 12000, yellow: 20000 },
    s2: { green: 5, yellow: 15 },
    s3: { green: 3000, yellow: 5000 },
    total: { green: 15000, yellow: 25000 },
    scopes: [
      { name: 'S1 — Vol', green: 12000, yellow: 20000 },
      { name: 'S2 — Sol', green: 5, yellow: 15 },
      { name: 'S3 — Amont', green: 3000, yellow: 5000 }
    ]
  },
  'Mercedes Actros 18T': {
    s1: { green: 75, yellow: 125 },
    s2: { green: 2, yellow: 8 },
    s3: { green: 15, yellow: 25 },
    total: { green: 90, yellow: 150 },
    scopes: [
      { name: 'S1 — Route', green: 75, yellow: 125 },
      { name: 'S2 — Entrepôt', green: 2, yellow: 8 },
      { name: 'S3 — Logis.', green: 15, yellow: 25 }
    ]
  }
};

interface ActionItem {
  priority: 'high' | 'medium' | 'low';
  text: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  activeView: 'home' | 'calculator' | 'profile' | 'history' = 'home';
  currentUser: User = { id: 0, name: '', emailContact: '', role: 'USER' };
  sectors: Sector[] = [];
  sectorsLoading = false;

  // Calculateur
  calcSector!: Sector;
  calcEquipment!: Equipment;
  calcStep = 1;
  calcQuantity = 1;
  calcInputs: Record<string, number> = {};
  calcResults: CalculationResult | null = null;
  calcLoading = false;
  selectedCategory = '';
  selectedScopes: boolean[] = [];

  // Historique





  
  history: CalculationResult[] = [];
  filteredHistory: CalculationResult[] = []
  selectedHistory: CalculationResult | null = null;
  historyLoading = false;
  historyPage = 0;
  historyTotal = 0;
  showHistoryStats = false;
  historyDateFrom = '';
  historyDateTo = '';

  // Profil
  profileForm!: FormGroup;
  profileEditing = false;
  profileLoading = false;
  profileMessage = '';
  profileError = '';

  error = '';
  success = '';

  // Améliorations UX
  showImpactCard = true;
  trendPercent = 0;
  @ViewChild('scopeChartCanvas') scopeChartCanvas!: ElementRef<HTMLCanvasElement>;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private tokenService: TokenService,
    private userService: UserService,
    private sectorService: SectorService,
    private calcService: CalculationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadUserProfile();
    this.loadSectors();
    this.loadHistory();
    this.profileForm = this.fb.group({
      name: ['', Validators.required],
      emailContact: ['', [Validators.required, Validators.email]],
      companyName: [''],
      password: ['']
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Normalisation
  private normalizeName(name: string): string {
    if (!name) return '';
    const n = name.toLowerCase();
    if (n.includes('rafale')) return 'Rafale F3-R';
    if (n.includes('a320') || n.includes('airbus')) return 'Airbus A320neo';
    if (n.includes('actros') || n.includes('mercedes')) return 'Mercedes Actros 18T';
    return name;
  }

  // Zones carbone
  get currentThreshold(): EquipmentThreshold | null {
    if (!this.hasCalcEquipment) return null;
    return CARBON_THRESHOLDS[this.normalizeName(this.calcEquipment.name)] ?? null;
  }

  private getZoneByLimits(value: number, green: number, yellow: number): CarbonZone {
    if (value < green) return 'green';
    if (value <= yellow) return 'yellow';
    return 'red';
  }

  getZone(value: number, type: 's1' | 's2' | 's3' | 'total', equipmentName: string): CarbonZone {
    const thr = CARBON_THRESHOLDS[this.normalizeName(equipmentName)];
    if (!thr) return 'green';
    const lim = thr[type];
    return this.getZoneByLimits(value, lim.green, lim.yellow);
  }

  getZoneLabel(zone: CarbonZone): string {
    switch (zone) {
      case 'green': return '🟢 SOBRE — Zone Verte';
      case 'yellow': return '🟡 STANDARD — Zone Jaune';
      case 'red': return '🔴 CRITIQUE — Zone Rouge';
    }
  }

  get totalZone(): CarbonZone {
    if (!this.calcResults || !this.hasCalcEquipment) return 'green';
    return this.getZone(this.calcResults.total, 'total', this.calcEquipment.name);
  }

  getScopeZone(scopeIndex: number): CarbonZone {
    if (!this.calcResults || !this.hasCalcEquipment) return 'green';
    const types: ('s1' | 's2' | 's3')[] = ['s1', 's2', 's3'];
    const values = [this.calcResults.scope1, this.calcResults.scope2, this.calcResults.scope3];
    return this.getZone(values[scopeIndex], types[scopeIndex], this.calcEquipment.name);
  }

  getScopeNeedlePct(i: number): number {
    if (!this.currentThreshold || !this.calcResults) return 3;
    const vals = [this.resScope1, this.resScope2, this.resScope3];
    const max = this.currentThreshold.scopes[i].yellow * 1.5;
    let pct = (vals[i] / max) * 100;
    return Math.min(97, Math.max(3, pct));
  }

  getScopeColor(i: number): string {
    const z = this.getScopeZone(i);
    return z === 'green' ? '#22c55e' : z === 'yellow' ? '#f59e0b' : '#ef4444';
  }

  getTotalColor(): string {
    const z = this.totalZone;
    return z === 'green' ? '#22c55e' : z === 'yellow' ? '#f59e0b' : '#ef4444';
  }

  get totalNeedlePct(): number {
    if (!this.calcResults || !this.currentThreshold) return 3;
    const max = this.currentThreshold.total.yellow * 1.5;
    let pct = (this.calcResults.total / max) * 100;
    return Math.min(97, Math.max(3, pct));
  }

  getDynamicActions(): ActionItem[] {
    const actions: ActionItem[] = [];
    if (!this.calcResults || !this.currentThreshold) return actions;
    const s1 = this.resScope1, s2 = this.resScope2, s3 = this.resScope3;
    const thr = this.currentThreshold;

    if (s1 > thr.s1.yellow) {
      actions.push({ priority: 'high', text: '🔴 Scope 1 critique : réduisez la consommation directe (carburant, gaz) via des alternatives bas-carbone.' });
    } else if (s1 > thr.s1.green) {
      actions.push({ priority: 'medium', text: '🟡 Scope 1 modéré : optimisez l’efficacité énergétique (formation éco-conduite).' });
    }
    if (s2 > thr.s2.yellow) {
      actions.push({ priority: 'high', text: '🔴 Scope 2 critique : passez à une électricité verte ou réduisez la consommation électrique.' });
    } else if (s2 > thr.s2.green) {
      actions.push({ priority: 'medium', text: '🟡 Scope 2 modéré : auditez les équipements électriques.' });
    }
    if (s3 > thr.s3.yellow) {
      actions.push({ priority: 'high', text: '🔴 Scope 3 critique : révisez votre chaîne d’approvisionnement.' });
    } else if (s3 > thr.s3.green) {
      actions.push({ priority: 'low', text: '🟢 Scope 3 maîtrisé : maintenez une veille sur les facteurs d’émission amont.' });
    }
    if (actions.length === 0) {
      actions.push({ priority: 'low', text: '✅ Tous les scopes sont en zone verte. Continuez vos bonnes pratiques !' });
    }
    return actions.slice(0, 3);
  }

  getCarbonEquivalent(): { trees: number; cars: number } {
    const total = this.resTotal;
    return { trees: Math.round(total * 50), cars: Math.round(total * 5000) };
  }

  private updateTrend(): void {
    if (!this.calcEquipment || !this.calcResults) return;
    const previous = this.history
      .filter(h => h.equipmentName === this.calcEquipment.name && h.id !== this.calcResults?.id)
      .sort((a, b) => new Date(b.calculatedAt).getTime() - new Date(a.calculatedAt).getTime())[0];
    if (previous && previous.total > 0) {
      this.trendPercent = ((this.calcResults.total - previous.total) / previous.total) * 100;
    } else {
      this.trendPercent = 0;
    }
  }

  animateZoneChange(zone: CarbonZone): void {
    const el = document.querySelector('.zone-verdict');
    if (el) {
      el.classList.add('zone-flash');
      setTimeout(() => el.classList.remove('zone-flash'), 400);
    }
  }

  getThresholdIcon(zone: CarbonZone): string {
    switch (zone) {
      case 'green': return '🟢';
      case 'yellow': return '🟡';
      case 'red': return '🔴';
    }
  }

  getScopeAriaLabel(scopeIndex: number): string {
    const value = [this.resScope1, this.resScope2, this.resScope3][scopeIndex];
    const zone = this.getScopeZone(scopeIndex);
    const zoneLabel = zone === 'green' ? 'faible' : zone === 'yellow' ? 'modéré' : 'critique';
    return `Scope ${scopeIndex + 1}, valeur ${value.toFixed(2)} tonnes CO2 équivalent, impact ${zoneLabel}`;
  }

  // Historique zones
  getHistoryZone(h: CalculationResult): CarbonZone {
    return this.getZone(h.total, 'total', h.equipmentName ?? '');
  }
  getHistoryZoneLabel(h: CalculationResult): string {
    return this.getZoneLabel(this.getHistoryZone(h));
  }
  getHistoryThreshold(h: CalculationResult): EquipmentThreshold | null {
    return CARBON_THRESHOLDS[this.normalizeName(h.equipmentName ?? '')] ?? null;
  }
  getScopeValue(h: CalculationResult, i: number): number {
    return [h.scope1, h.scope2, h.scope3][i] ?? 0;
  }
  getHistoryScopeZone(h: CalculationResult, i: number): CarbonZone {
    const thr = this.getHistoryThreshold(h);
    if (!thr) return 'green';
    const sc = thr.scopes[i];
    return this.getZoneByLimits(this.getScopeValue(h, i), sc.green, sc.yellow);
  }
  getHistoryNeedlePct(h: CalculationResult, i: number): number {
    const thr = this.getHistoryThreshold(h);
    if (!thr) return 3;
    const max = thr.scopes[i].yellow * 1.5;
    let pct = (this.getScopeValue(h, i) / max) * 100;
    return Math.min(97, Math.max(3, pct));
  }
  getHistoryTotalNeedlePct(h: CalculationResult): number {
    const thr = this.getHistoryThreshold(h);
    if (!thr) return 3;
    const max = thr.total.yellow * 1.5;
    let pct = (h.total / max) * 100;
    return Math.min(97, Math.max(3, pct));
  }
  getHistoryScopeColor(h: CalculationResult, i: number): string {
    const z = this.getHistoryScopeZone(h, i);
    return z === 'green' ? '#22c55e' : z === 'yellow' ? '#f59e0b' : '#ef4444';
  }

  // Accesseurs résultats
  get hasCalcResults(): boolean { return this.calcResults !== null; }
  get hasCalcSector(): boolean { return !!this.calcSector; }
  get hasCalcEquipment(): boolean { return !!this.calcEquipment; }
  get resScope1(): number { return this.calcResults?.scope1 ?? 0; }
  get resScope2(): number { return this.calcResults?.scope2 ?? 0; }
  get resScope3(): number { return this.calcResults?.scope3 ?? 0; }
  get resTotal(): number { return this.calcResults?.total ?? 0; }
  get resFlex1(): number { return this.resTotal > 0 ? this.resScope1 / this.resTotal : 0; }
  get resFlex2(): number { return this.resTotal > 0 ? this.resScope2 / this.resTotal : 0; }
  get resFlex3(): number { return this.resTotal > 0 ? this.resScope3 / this.resTotal : 0; }
  get resPct1(): number { return this.resTotal > 0 ? (this.resScope1 / this.resTotal) * 100 : 0; }
  get resPct2(): number { return this.resTotal > 0 ? (this.resScope2 / this.resTotal) * 100 : 0; }
  get resPct3(): number { return this.resTotal > 0 ? (this.resScope3 / this.resTotal) * 100 : 0; }
  get totalCalcs(): number { return this.historyTotal; }
  get recentCalcs(): CalculationResult[] { return this.history.slice(0, 5); }

  getRange(_key: string): any { return null; }
  isOutOfRange(_key: string, _value: number): boolean { return false; }

  // Calculateur
  openSectorCalculator(sector: Sector): void {
    this.calcSector = sector;
    this.calcStep = 1;
    this.calcResults = null;
    this.calcEquipment = undefined!;
    this.selectedCategory = '';
    this.selectedScopes = sector.scopes?.map(() => true) ?? [];
    this.calcQuantity = 1;
    this.activeView = 'calculator';
    this.trendPercent = 0;
  }
  getCategories(): string[] {
    if (!this.calcSector?.equipments) return [];
    return [...new Set(this.calcSector.equipments.map(e => e.category))];
  }
  getEquipmentsByCategory(cat: string): Equipment[] {
    return this.calcSector?.equipments?.filter(e => e.category === cat) ?? [];
  }
  selectCategory(cat: string): void { this.selectedCategory = cat; }
  onEquipmentSelect(eq: Equipment): void {
    this.calcEquipment = eq;
    this.calcInputs = { ...(eq.presetValues ?? {}) };
    this.calcResults = null;
    this.trendPercent = 0;
  }
  isScopeSelected(i: number): boolean { return this.selectedScopes[i] ?? false; }
  toggleScope(i: number): void { this.selectedScopes[i] = !this.selectedScopes[i]; }
  anyScopeSelected(): boolean { return this.selectedScopes.some(Boolean); }
  changeQuantity(delta: number): void {
    this.calcQuantity = Math.max(1, Math.min(9999, this.calcQuantity + delta));
  }
  getCalcVariables(): { key: string; description: string }[] {
    if (!this.hasCalcEquipment || !this.calcSector) return [];
    const keys = new Set<string>();
    this.calcSector.scopes.forEach((sc: ScopeDef, i: number) => {
      if (this.isScopeSelected(i)) {
        const vars: ScopeVariable[] = sc.vars ?? sc.variables ?? [];
        vars.forEach(v => keys.add(v.key));
      }
    });
    const result: { key: string; description: string }[] = [];
    keys.forEach(key => {
      if (!(key in (this.calcEquipment.presetValues ?? {}))) return;
      let desc = '';
      for (const sc of this.calcSector.scopes) {
        const vars: ScopeVariable[] = sc.vars ?? sc.variables ?? [];
        const found = vars.find(v => v.key === key);
        if (found) { desc = found.description ?? found.desc ?? key; break; }
      }
      result.push({ key, description: desc });
    });
    return result;
  }
  calculate(): void {
    if (!this.hasCalcEquipment || !this.anyScopeSelected()) return;
    this.calcLoading = true;
    this.error = '';
    const selectedScopes: number[] = this.selectedScopes.map((checked, i) => checked ? i : -1).filter(i => i >= 0);
    const payload: CalculationRequest = {
      sectorId: this.calcSector.id,
      equipmentId: this.calcEquipment.id,
      quantity: this.calcQuantity,
      selectedScopes,
      inputs: this.calcInputs
    };
    this.calcService.calculate(payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: CalculationResult) => {
        this.calcResults = res;
        this.calcStep = 4;
        this.calcLoading = false;
        this.loadHistory();
        this.updateTrend();
        this.animateZoneChange(this.totalZone);
        this.cdr.detectChanges();
        this.drawSimpleChart();
      },
      error: (err: any) => {
        this.error = err?.error?.message ?? 'Erreur lors du calcul.';
        this.calcLoading = false;
        this.cdr.detectChanges();
      }
    });
  }
  private drawSimpleChart(): void {
    if (!this.scopeChartCanvas || !this.calcResults) return;
    const canvas = this.scopeChartCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const values = [this.resScope1, this.resScope2, this.resScope3];
    const maxVal = Math.max(...values, 1);
    const colors = ['#e3a008', '#3b82f6', '#8b5cf6'];
    const barWidth = (w - 40) / 3 - 10;
    for (let i = 0; i < 3; i++) {
      const x = 20 + i * (barWidth + 10);
      const height = (values[i] / maxVal) * (h - 40);
      ctx.fillStyle = colors[i];
      ctx.fillRect(x, h - 20 - height, barWidth, height);
      ctx.fillStyle = '#1f2937';
      ctx.font = '10px sans-serif';
      ctx.fillText(`S${i+1}`, x + barWidth/2 - 6, h - 8);
    }
  }
  goBackToModify(): void { this.calcStep = 3; }
  backToHome(): void {
    this.activeView = 'home';
    this.calcResults = null;
    this.calcStep = 1;
  }

  // Historique
  loadHistory(): void {
    this.historyLoading = true;
    this.calcService.getHistory(this.historyPage).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.history = res.content;
        this.historyTotal = res.totalElements;
          this.filteredHistory = [...this.history];
          this.applyDateFilter();

        this.historyLoading = false;
        this.cdr.detectChanges();
      },
      error: () => { this.historyLoading = false; }
    });
  }
  applyDateFilter(): void {

  if (!this.historyDateFrom && !this.historyDateTo) {
    this.filteredHistory = [...this.history];
    return;
  }

  this.filteredHistory = this.history.filter(h => {

    const calcDate = new Date(h.calculatedAt);

    const from = this.historyDateFrom
      ? new Date(this.historyDateFrom)
      : null;

    const to = this.historyDateTo
      ? new Date(this.historyDateTo + 'T23:59:59')
      : null;

    const validFrom = !from || calcDate >= from;
    const validTo = !to || calcDate <= to;

    return validFrom && validTo;
  });
}
  showHistoryDetails(h: CalculationResult): void {
    this.selectedHistory = (this.selectedHistory?.id === h.id) ? null : h;
    this.showHistoryStats = !!this.selectedHistory;
  }
  deleteHistoryEntry(id: number): void {
    this.calcService.deleteById(id).pipe(takeUntil(this.destroy$)).subscribe(() => this.loadHistory());
  }
  clearHistory(): void {
    if (!confirm('Supprimer tout l\'historique ?')) return;
    this.calcService.clearHistory().pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.history = [];
      this.historyTotal = 0;
      this.cdr.detectChanges();
    });
  }
  prevPage(): void { if (this.historyPage > 0) { this.historyPage--; this.loadHistory(); } }
  nextPage(): void { this.historyPage++; this.loadHistory(); }

  // Profil
  enableProfileEdit(): void {
    this.profileForm.patchValue({
      name: this.currentUser.name,
      emailContact: this.currentUser.emailContact,
      companyName: this.currentUser.companyName ?? '',
      password: ''
    });
    this.profileEditing = true;
    this.profileError = '';
    this.profileMessage = '';
  }
  cancelProfileEdit(): void { this.profileEditing = false; }
  saveProfile(): void {
    if (this.profileForm.invalid) return;
    this.profileLoading = true;
    this.profileError = '';
    const val = this.profileForm.value;
    const payload: any = {
      name: val.name,
      emailContact: val.emailContact,
      companyName: val.companyName
    };
    if (val.password) payload.password = val.password;
    this.userService.update(this.currentUser.id, payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (u: User) => {
        this.currentUser = u;
        this.profileEditing = false;
        this.profileLoading = false;
        this.profileMessage = 'Profil mis à jour avec succès.';
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.profileError = err?.error?.message ?? 'Erreur lors de la mise à jour.';
        this.profileLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // Utilitaires
  setView(view: 'home' | 'calculator' | 'profile' | 'history'): void {
    this.activeView = view;
    if (view === 'history') this.loadHistory();
  }
  logout(): void { this.authService.logout(); }
  getInitials(name: string): string { return name ? name.charAt(0).toUpperCase() : '?'; }
  trackById(_: number, item: any): number { return item.id; }

  private loadUserProfile(): void {
    this.userService.getMe().pipe(takeUntil(this.destroy$)).subscribe({
      next: u => { this.currentUser = u; this.cdr.detectChanges(); }
    });
  }
  private loadSectors(): void {
    this.sectorsLoading = true;
    this.sectorService.getAll().pipe(takeUntil(this.destroy$)).subscribe({
      next: s => { this.sectors = s; this.sectorsLoading = false; this.cdr.detectChanges(); },
      error: () => { this.sectorsLoading = false; }
    });
  }
}