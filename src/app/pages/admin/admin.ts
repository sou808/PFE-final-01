import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UserService, User } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { SectorService, Sector, ScopeDef, ScopeVariable, Equipment } from '../../core/services/sector.service';
import { ToastService } from '../../core/services/toast.service';
import { ToastContainerComponent } from '../../shared/toast-container/toast-container.component';

export type EquipmentSpec   = { label: string; value: string; icon?: string; };
export type EquipmentPreset = Equipment & { specs: EquipmentSpec[]; presetValues: Record<string,number>; };
export type { Sector, ScopeDef, ScopeVariable };

export interface RegisterRequest { name: string; email: string; password: string; companyName: string; }
export interface ParamRange { min: number; max: number; step: number; hint: string; }

export const ADMIN_PARAM_RANGES: Record<string, ParamRange> = {
  heures_vol:            { min: 50,       max: 6000,     step: 10,    hint: 'Militaire (chasse): 150–300 h/an | Commercial: 2 500–5 500 | Affaires: 100–800 h/an' },
  conso_horaire_kg:      { min: 400,      max: 7000,     step: 50,    hint: '⚠️ Chasse (Rafale/F-16/Mirage 2000D): 2 500–3 000 kg/h | Jet affaires léger: 400–900 | Monocouloir: 1 800–2 800 | Long-courrier: 4 000–7 000 kg/h' },
  facteur_emission_kero: { min: 2.5,      max: 2.6,      step: 0.01,  hint: 'ADEME 2024 — Jet-A1/JP-8 : 2.54 kg CO₂/kg (valeur normalisée)' },
  rfi_factor:            { min: 1.0,      max: 2.5,      step: 0.1,   hint: 'CO₂ seul: 1.0 | Croisière civile ≤10 000m: 1.9 | Haute altitude FL450: 2.2' },
  elec_sol_MWh:          { min: 5,        max: 800,      step: 5,     hint: 'Jet affaires: 5–25 MWh | Monocouloir: 100–250 | Long-courrier: 300–600 | Militaire chasse: 30–60 MWh/an' },
  facteur_reseau:        { min: 0.0001,   max: 0.5,      step: 0.001, hint: 'France 2024 (RTE): 0.0567 | Allemagne: 0.366 | UK: 0.212 | 100% renouvelable: ~0.001 tCO₂/MWh' },
  prod_carburant_kg:     { min: 0,        max: 50000000, step: 1000,  hint: '= heures_vol × conso_horaire_kg. Militaire: 0 si non applicable. Mirage 2000D: ≈ 605 000 kg/an' },
  fret_tkm:              { min: 0,        max: 500000,   step: 100,   hint: 'Militaire/chasse/affaires: 0 | Monocouloir: 5 000–15 000 | Long-courrier: 15 000–40 000 tonne.km/an' },
  km_annuels:            { min: 5000,     max: 600000,   step: 1000,  hint: 'Utilitaire urbain: 15 000–30 000 | Porteur: 60 000–120 000 | Semi-remorque: 80 000–160 000 | TGV: 300 000–500 000 km/an' },
  consommation_100km:    { min: 0,        max: 60,       step: 0.5,   hint: 'Électrique pur (BEV): 0 | Utilitaire diesel: 7–12 | PHEV: 3–6 | Porteur: 15–22 | Semi-remorque: 22–35 L/100km' },
  facteur_carburant:     { min: 2.0,      max: 3.0,      step: 0.01,  hint: 'Diesel ADEME 2024: 2.65 | GNV: 2.04 | Essence SP95: 2.31 | HVO biodiesel: 0.18 kg CO₂/L' },
  elec_kwh:              { min: 0,        max: 5000000,  step: 1000,  hint: 'Kangoo E-Tech: 3 000–5 000 kWh | Volvo FH Élec: 150 000–250 000 | TGV Duplex: 1 200 000–2 000 000 kWh/an' },
  tonnes_fret:           { min: 0,        max: 5000,     step: 0.5,   hint: 'Utilitaire léger: 0,5–2 t | Fourgon: 2–5 t | Porteur: 5–12 t | Semi-remorque: 20–26 t | Train fret: 500–4 000 t' },
  gaz_MWh:               { min: 100,      max: 80000,    step: 100,   hint: 'EHPAD 80L: 1 000–1 500 | Clinique SSR: 1 800–2 800 | CH 300L: 6 000–12 000 | CHU 800L: 18 000–35 000 MWh' },
  fioul_litres:          { min: 0,        max: 100000,   step: 500,   hint: 'EHPAD: 1 000–2 000 | Clinique: 3 000–6 000 | CH: 8 000–16 000 | CHU: 25 000–50 000 L/an' },
  elec_MWh:              { min: 100,      max: 80000,    step: 100,   hint: 'Bloc dermato/HDJ: 500–800 | EHPAD 80L: 500–800 | Bloc cardio: 2 000–3 500 | CH 300L: 5 000–9 000 | CHU 800L: 20 000–35 000 MWh' },
  achats_ke:             { min: 50,       max: 60000,    step: 100,   hint: 'EHPAD: 200–400 k€ | Bloc dermato: 300–500 k€ | Bloc cardio: 1 800–2 500 k€ | CH: 3 000–6 000 | CHU: 12 000–25 000 k€/an' },
  dasri_tonnes:          { min: 0.5,      max: 500,      step: 0.5,   hint: 'EHPAD: 2–5 t | Bloc dermato: 2–4 t | Clinique SSR: 8–15 t | CH 300L: 35–60 t | CHU 800L: 120–250 t/an' },
  employes_etp:          { min: 10,       max: 10000,    step: 10,    hint: 'Bloc dermato: 35–55 ETP | EHPAD 80L: 60–120 | Clinique SSR: 120–250 | CH 300L: 600–1 100 | CHU 800L: 2 500–5 000 ETP' },
};

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, ToastContainerComponent],
  templateUrl: './admin.html',
  styleUrls: ['./admin.scss']
})
export class AdminComponent implements OnInit {

  activeMenu = 'users';

  // ── Users ──────────────────────────────────────────────────────────────
  users: User[]             = [];
  loading                   = false;
  error                     = '';
  success                   = '';
  showAddModal              = false;
  showEditModal             = false;
  showDeleteModal           = false;
  selectedUser: User | null = null;
  addForm!: FormGroup;
  editForm!: FormGroup;

  // ── Search ─────────────────────────────────────────────────────────────
  searchTerm = '';

  // ── Sectors ────────────────────────────────────────────────────────────
  sectors: Sector[]             = [];
  showSectorModal               = false;
  showDelSectorModal            = false;
  editingSector: Sector | null  = null;
  deletingSector: Sector | null = null;
  sectorFormActiveScopeTab      = 0;
  activeScopeIndex: Record<number, number> = {};
  expandedSector: number | null = null;
  sectorsLoading                = false;
  sectorForm                    = this.emptySectorForm();

  colorOptions = [
    { label: '🔵 Bleu ciel',   value: '#E6F1FB' },
    { label: '🟢 Vert menthe', value: '#E1F5EE' },
    { label: '🔴 Rose pêche',  value: '#FAE8ED' },
    { label: '🟣 Lilas',       value: '#EEEDFE' },
    { label: '🟠 Corail',      value: '#FAECE7' },
    { label: '🟡 Ambre',       value: '#FAEEDA' },
    { label: '💚 Vert olive',  value: '#EAF3DE' },
    { label: '🩶 Gris perle',  value: '#F0F2F5' },
  ];

  // ── Equipment ──────────────────────────────────────────────────────────
  showEquipmentModal              = false;
  showDelEquipmentModal           = false;
  editingEquipment: Equipment | null  = null;
  deletingEquipment: Equipment | null = null;
  currentSectorForEq: Sector | null   = null;
  selectedCategory                    = '';

  equipmentForm: {
    name: string; manufacturer: string; family: string; category: string;
    specs: EquipmentSpec[];
    presetValues: { key: string; value: number; description: string }[];
  } = { name:'', manufacturer:'', family:'', category:'', specs:[], presetValues:[] };

  // ── Calculator ─────────────────────────────────────────────────────────
  showCalculator              = false;
  calcSector: Sector | null   = null;
  calcEquipment: Equipment | null = null;
  private _calcQuantity       = 1;
  get calcQuantity(): number  { return this._calcQuantity; }
  set calcQuantity(val: number | string) {
    const n = parseInt(String(val), 10);
    this._calcQuantity = isNaN(n) || n < 1 ? 1 : n;
  }
  calcScopesSelected: Record<number,boolean>  = { 0:true, 1:true, 2:true };
  calcInputs: Record<string,number>           = {};
  calcResults: { scope1:number; scope2:number; scope3:number; total:number } | null = null;
  sectorNames: string[] = [];

  constructor(
    private userService:   UserService,
    private authService:   AuthService,
    private sectorService: SectorService,
    private fb:            FormBuilder,
    private router:        Router,
    private toast:         ToastService
  ) {}

  ngOnInit(): void {
    this.initForms();
    this.loadUsers();
    this.loadSectors();
  }

  // ── Data loading ───────────────────────────────────────────────────────

  private loadSectors(): void {
    this.sectorsLoading = true;
    this.sectorService.getAll().subscribe({
      next: data => {
        this.sectors = data.map(s => this.adaptSector(s));
        this.sectors.forEach(s => { if (s.id) this.activeScopeIndex[s.id] = 0; });
        this.updateSectorNames();
        this.sectorsLoading = false;
      },
      error: () => { this.error = 'Impossible de charger les secteurs.'; this.sectorsLoading = false; }
    });
  }

  private adaptSector(s: any): Sector {
    return {
      ...s,
      desc: s.description,
      scopes: (s.scopes || []).map((sc: any) => ({
        ...sc,
        desc: sc.description,
        vars: (sc.variables || sc.vars || []).map((v: any) => ({
          ...v,
          desc: v.description || v.desc || ''
        }))
      })),
      equipments: (s.equipments || []).map((eq: any) => ({
        ...eq,
        specs: eq.specs || [],
        presetValues: eq.presetValues || {}
      }))
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // USERS
  // ════════════════════════════════════════════════════════════════════════

  initForms(): void {
    this.addForm = this.fb.group({
      name:        ['', [Validators.required, Validators.minLength(2)]],
      email:       ['', [Validators.required, Validators.email]],
      password:    ['', [Validators.required, Validators.minLength(6)]],
      companyName: ['', [Validators.required, Validators.minLength(2)]]
    });
    this.editForm = this.fb.group({
      name:         ['', [Validators.required, Validators.minLength(2)]],
      emailContact: ['', [Validators.required, Validators.email]],
      companyName:  ['', [Validators.required, Validators.minLength(2)]],
      password:     ['', [Validators.minLength(6)]]
    });
  }

  loadUsers(): void {
    this.loading = true; this.error = '';
    this.userService.getAll().subscribe({
      next: data => { this.users = [...data]; this.loading = false; },
      error: err  => { this.error = `Erreur ${err.status}`; this.loading = false; }
    });
  }

  // ── Getters ────────────────────────────────────────────────────────────
  get userCount(): number {
    return this.users.filter(u => u.role !== 'ADMIN').length;
  }

  get companyCount(): number {
    return new Set(
      this.users.filter(u => u.role !== 'ADMIN').map(u => u.companyName).filter(Boolean)
    ).size;
  }

  get nonAdminUsers(): User[] {
    return this.users.filter(u => u.role !== 'ADMIN');
  }

  get filteredUsers(): User[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.nonAdminUsers;
    return this.nonAdminUsers.filter(u =>
      (u.name         || '').toLowerCase().includes(term) ||
      (u.emailContact || '').toLowerCase().includes(term) ||
      (u.companyName  || '').toLowerCase().includes(term)
    );
  }

  getInitials(name: string): string {
    return (name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
  getAvatarColor(role: string): string { return role === 'ADMIN' ? '#e0f2e8' : '#e6f1fb'; }
  getTextColor(role: string):   string { return role === 'ADMIN' ? '#085041' : '#0c447c'; }

  openAdd(): void { this.addForm.reset(); this.showAddModal = true; this.error = ''; this.success = ''; }

  submitAdd(): void {
    if (this.addForm.invalid) { this.addForm.markAllAsTouched(); return; }
    this.loading = true; this.error = '';
    this.userService.create({
      name:        this.addForm.value.name,
      email:       this.addForm.value.email,
      password:    this.addForm.value.password,
      companyName: this.addForm.value.companyName
    }).subscribe({
      next: () => {
        this.loading = false;
        this.toast.success('✅ Utilisateur créé avec succès.');
        this.loadUsers();
        setTimeout(() => { this.showAddModal = false; }, 400);
      },
      error: (err: any) => {
        this.toast.error(err.error?.message || 'Erreur lors de la création.');
        this.loading = false;
      }
    });
  }

  openEdit(user: User): void {
    this.selectedUser = user;
    this.editForm.patchValue({
      name:         user.name,
      emailContact: user.emailContact ?? '',
      companyName:  user.companyName  ?? '',
      password:     ''
    });
    this.showEditModal = true; this.error = ''; this.success = '';
  }

  submitEdit(): void {
    if (!this.selectedUser || this.editForm.invalid) { this.editForm.markAllAsTouched(); return; }
    this.loading = true;
    const payload: any = {
      name:         this.editForm.value.name,
      emailContact: this.editForm.value.emailContact,
      companyName:  this.editForm.value.companyName
    };
    const pwd = this.editForm.value.password?.trim();
    if (pwd) payload.password = pwd;
    this.userService.update(this.selectedUser.id, payload).subscribe({
      next: () => {
        this.loading = false;
        this.toast.success('✏️ Utilisateur modifié avec succès.');
        this.loadUsers();
        setTimeout(() => { this.showEditModal = false; }, 400);
      },
      error: () => { this.toast.error('Erreur lors de la modification.'); this.loading = false; }
    });
  }

  openDelete(user: User): void { this.selectedUser = user; this.showDeleteModal = true; this.error = ''; }

  confirmDelete(): void {
    if (!this.selectedUser) return;
    this.loading = true;
    this.userService.delete(this.selectedUser.id).subscribe({
      next: () => {
        this.loading = false;
        this.toast.success('🗑️ Utilisateur supprimé.');
        this.loadUsers();
        setTimeout(() => { this.showDeleteModal = false; }, 400);
      },
      error: () => { this.toast.error('Erreur lors de la suppression.'); this.loading = false; }
    });
  }

  // ════════════════════════════════════════════════════════════════════════
  // SECTORS CRUD
  // ════════════════════════════════════════════════════════════════════════

  updateSectorNames(): void { this.sectorNames = this.sectors.map(s => s.name); }
  getActiveScopeIndex(id: number): number { return this.activeScopeIndex[id] ?? 0; }
  setActiveScope(id: number, idx: number): void { this.activeScopeIndex[id] = idx; }
  toggleExpand(id: number): void {
    this.expandedSector = this.expandedSector === id ? null : id;
    if (this.expandedSector === id) this.activeScopeIndex[id] = 0;
  }
  isExpanded(id: number): boolean { return this.expandedSector === id; }

  emptySectorForm() {
    return {
      name: '', desc: '', icon: '✈️', color: '#E6F1FB', unitLabel: 'appareil',
      scopes: [
        { formula:'', unit:'tCO₂e', desc:'Émissions directes liées à la combustion des carburants.',  vars: [] as ScopeVariable[] },
        { formula:'', unit:'tCO₂e', desc:'Émissions indirectes liées à la consommation d\'énergie.',  vars: [] as ScopeVariable[] },
        { formula:'', unit:'tCO₂e', desc:'Autres émissions indirectes de la chaîne de valeur.',        vars: [] as ScopeVariable[] }
      ]
    };
  }

  openAddSector(): void {
    this.editingSector = null;
    this.sectorForm    = this.emptySectorForm();
    this.sectorFormActiveScopeTab = 0;
    this.showSectorModal = true; this.error = ''; this.success = '';
  }

  openEditSector(sector: Sector, focusScopeIdx?: number): void {
    this.editingSector = sector;
    this.sectorForm = {
      name:      sector.name,
      desc:      (sector as any).desc || sector.description || '',
      icon:      sector.icon      || '🏭',
      color:     sector.color     || '#E1F5EE',
      unitLabel: sector.unitLabel || 'appareil',
      scopes: sector.scopes.map(sc => ({
        formula: sc.formula,
        unit:    sc.unit,
        desc:    (sc as any).desc || sc.description || '',
        vars:    ((sc as any).vars || sc.variables || []).map((v: any) => ({
          key:  v.key  || '',
          desc: v.description || v.desc || ''
        }))
      }))
    };
    this.showSectorModal = true;
    if (focusScopeIdx !== undefined) this.sectorFormActiveScopeTab = focusScopeIdx;
  }

  saveSector(): void {
    if (!this.sectorForm.name.trim()) { this.error = 'Le nom du secteur est requis.'; return; }
    this.error = '';
    const TITLES = [
      'Émissions directes (combustion)',
      'Émissions indirectes énergie',
      'Émissions indirectes chaîne de valeur'
    ];
    const payload: any = {
      name:        this.sectorForm.name.trim(),
      description: this.sectorForm.desc.trim(),
      icon:        this.sectorForm.icon.trim() || '🏭',
      color:       this.sectorForm.color,
      unitLabel:   this.sectorForm.unitLabel.trim() || 'appareil',
      scopes:      this.sectorForm.scopes.map((sc, i) => ({
        scopeNumber: i + 1,
        label:       `Scope ${i + 1}`,
        title:       TITLES[i] || `Scope ${i + 1}`,
        description: sc.desc,
        formula:     sc.formula.trim(),
        unit:        sc.unit.trim() || 'tCO₂e',
        variables:   sc.vars
          .filter(v => (v.key || '').trim())
          .map(v => ({ key: v.key.trim(), description: (v.desc || '').trim() }))
      }))
    };
    if (this.editingSector?.id) {
      this.sectorService.update(this.editingSector.id, payload).subscribe({
        next: updated => { this.afterSectorSave(updated, false); },
        error: err    => { this.toast.error(err.error?.message || 'Erreur lors de la modification.'); }
      });
    } else {
      this.sectorService.create(payload).subscribe({
        next: created => { this.afterSectorSave(created, true); },
        error: err    => { this.toast.error(err.error?.message || 'Erreur lors de la création.'); }
      });
    }
  }

  private afterSectorSave(s: Sector, isNew: boolean): void {
    this.loading = false;
    this.toast.success(isNew ? '✅ Secteur créé avec succès.' : '✏️ Secteur modifié avec succès.');
    this.loadSectors();
    setTimeout(() => { this.showSectorModal = false; }, 400);
  }

  openDeleteSector(sector: Sector): void { this.deletingSector = sector; this.showDelSectorModal = true; }

  confirmDeleteSector(): void {
    if (!this.deletingSector?.id) return;
    this.sectorService.delete(this.deletingSector.id).subscribe({
      next: () => {
        this.toast.success('🗑️ Secteur supprimé.');
        this.loadSectors();
        setTimeout(() => { this.showDelSectorModal = false; }, 400);
      },
      error: () => { this.toast.error('Erreur lors de la suppression du secteur.'); }
    });
  }

  addVar(scopeIdx: number): void { this.sectorForm.scopes[scopeIdx].vars.push({ key:'', desc:'' }); }
  removeVar(si: number, vi: number): void { this.sectorForm.scopes[si].vars.splice(vi, 1); }

  // ════════════════════════════════════════════════════════════════════════
  // EQUIPMENT CRUD
  // ════════════════════════════════════════════════════════════════════════

  getAllSectorVariables(sector: Sector): { key: string; desc: string }[] {
    const map = new Map<string, any>();
    sector.scopes.forEach(sc => {
      const vars = (sc as any).vars || sc.variables || [];
      vars.forEach((v: any) => {
        if (v.key && !map.has(v.key))
          map.set(v.key, { key: v.key, desc: v.description || v.desc || '' });
      });
    });
    return Array.from(map.values());
  }

  getCategoriesForSector(sector: Sector): string[] {
    const cats = new Set(sector.equipments.map((e: any) => e.category).filter(Boolean));
    return Array.from(cats);
  }

  openAddEquipment(sector: Sector): void {
    this.currentSectorForEq = sector;
    this.editingEquipment   = null;
    this.selectedCategory   = '';
    const vars = this.getAllSectorVariables(sector);
    this.equipmentForm = {
      name:'', manufacturer:'', family:'', category:'',
      specs: [
        { label:'Conso constructeur', value:'', icon:'⛽' },
        { label:'Vitesse croisière',  value:'', icon:'💨' },
        { label:'Capacité',           value:'', icon:'🪑' },
        { label:'Autonomie',          value:'', icon:'📍' },
        { label:'Note ≈',             value:'Valeurs approximatives — usage pédagogique', icon:'ℹ️' }
      ],
      presetValues: vars.map(v => ({ key: v.key, value: 0, description: v.desc }))
    };
    this.showEquipmentModal = true; this.error = '';
  }

  openEditEquipment(sector: Sector, eq: Equipment): void {
    this.currentSectorForEq = sector;
    this.editingEquipment   = eq;
    this.selectedCategory   = eq.category || '';
    const vars = this.getAllSectorVariables(sector);
    this.equipmentForm = {
      name:         eq.name,
      manufacturer: eq.manufacturer || '',
      family:       eq.family       || '',
      category:     eq.category     || '',
      specs:        (eq.specs || []).map((s: any) => ({ ...s })),
      presetValues: vars.map(v => ({
        key:         v.key,
        value:       (eq.presetValues || {})[v.key] ?? 0,
        description: v.desc
      }))
    };
    this.showEquipmentModal = true; this.error = '';
  }

  applyPresetCategory(category: string): void {
    this.selectedCategory = category;
    this.equipmentForm.category = category;
    const aeroPresets: Record<string, Record<string,number>> = {
      'Militaire':  { heures_vol:180,  conso_horaire_kg:2750, facteur_emission_kero:2.54, rfi_factor:1.9, elec_sol_MWh:40,  facteur_reseau:0.0567, prod_carburant_kg:495000,  fret_tkm:0    },
      'Commercial': { heures_vol:3500, conso_horaire_kg:2200, facteur_emission_kero:2.54, rfi_factor:2.0, elec_sol_MWh:180, facteur_reseau:0.0567, prod_carburant_kg:7700000, fret_tkm:8500 },
      'Affaires':   { heures_vol:500,  conso_horaire_kg:1850, facteur_emission_kero:2.54, rfi_factor:2.2, elec_sol_MWh:22,  facteur_reseau:0.0567, prod_carburant_kg:925000,  fret_tkm:2000 },
    };
    const preset = aeroPresets[category];
    if (!preset) return;
    this.equipmentForm.presetValues = this.equipmentForm.presetValues.map(pv => ({
      ...pv,
      value: preset[pv.key] !== undefined ? preset[pv.key] : pv.value
    }));
  }

  addSpec(): void { this.equipmentForm.specs.push({ label:'', value:'', icon:'' }); }
  removeSpec(idx: number): void { this.equipmentForm.specs.splice(idx, 1); }

  saveEquipment(): void {
    if (!this.currentSectorForEq) return;
    if (!this.equipmentForm.name.trim()) { this.error = 'Le nom est requis.'; return; }
    this.error = '';
    const presetValues: Record<string,number> = {};
    this.equipmentForm.presetValues.forEach(pv => {
      if (pv.key.trim()) presetValues[pv.key] = Number(pv.value) || 0;
    });
    const payload: any = {
      name:         this.equipmentForm.name.trim(),
      manufacturer: this.equipmentForm.manufacturer.trim(),
      family:       this.equipmentForm.family.trim(),
      category:     this.equipmentForm.category.trim(),
      specs:        this.equipmentForm.specs.filter(s => s.label && s.value),
      presetValues
    };
    if (this.editingEquipment?.id) {
      this.sectorService.updateEquipment(this.editingEquipment.id, payload).subscribe({
        next: () => { this.toast.success('✏️ Équipement modifié avec succès.'); this.loadSectors(); setTimeout(() => { this.showEquipmentModal = false; }, 400); },
        error: err => { this.toast.error(err.error?.message || 'Erreur lors de la modification.'); }
      });
    } else {
      this.sectorService.addEquipment(this.currentSectorForEq.id!, payload).subscribe({
        next: () => { this.toast.success('✅ Équipement ajouté avec succès.'); this.loadSectors(); setTimeout(() => { this.showEquipmentModal = false; }, 400); },
        error: err => { this.toast.error(err.error?.message || 'Erreur lors de l\'ajout.'); }
      });
    }
  }

  openDeleteEquipment(sector: Sector, eq: Equipment): void {
    this.currentSectorForEq = sector; this.deletingEquipment = eq; this.showDelEquipmentModal = true;
  }

  confirmDeleteEquipment(): void {
    if (!this.deletingEquipment?.id) return;
    this.sectorService.deleteEquipment(this.deletingEquipment.id).subscribe({
      next: () => { this.toast.success('🗑️ Équipement supprimé.'); this.loadSectors(); setTimeout(() => { this.showDelEquipmentModal = false; }, 400); },
      error: () => { this.toast.error('Erreur lors de la suppression.'); }
    });
  }

  // ════════════════════════════════════════════════════════════════════════
  // CALCULATOR
  // ════════════════════════════════════════════════════════════════════════

  openCalculator(sector: Sector): void {
    this.calcSector = sector; this.calcEquipment = null; this.calcQuantity = 1;
    this.calcInputs = {}; this.calcResults = null;
    this.calcScopesSelected = { 0:true, 1:true, 2:true };
    this.showCalculator = true;
  }

  closeCalculator(): void { this.showCalculator = false; this.calcSector = null; this.calcResults = null; }

  onCalcEquipmentSelect(eq: Equipment): void {
    this.calcEquipment = eq;
    this.calcInputs    = Object.assign({}, eq.presetValues || {});
    this.calcResults   = null;
  }

  toggleScopeSelection(idx: number): void { this.calcScopesSelected[idx] = !this.calcScopesSelected[idx]; this.calcResults = null; }
  isScopeSelected(idx: number):  boolean  { return !!this.calcScopesSelected[idx]; }
  anyScopeSelected():            boolean  { return Object.values(this.calcScopesSelected).some(v => v); }

  evaluateFormula(formula: string, values: Record<string,number>): number {
    try {
      let expr = formula;
      const keys = Object.keys(values).sort((a, b) => b.length - a.length);
      for (const k of keys) expr = expr.split(k).join(String(Number(values[k]) || 0));
      if (/[a-zA-Z_]/.test(expr)) return 0;
      if (!/^[\d\s+\-*/().,eE]+$/.test(expr)) return 0;
      // eslint-disable-next-line no-new-func
      const result = Function('"use strict"; return (' + expr + ')')();
      return isFinite(result) ? Math.round(result * 100) / 100 : 0;
    } catch { return 0; }
  }

  calculateAll(): void {
    if (!this.calcSector) return;
    const results = { scope1:0, scope2:0, scope3:0, total:0 };
    const inputs  = { ...this.calcInputs, nb_appareils: this.calcQuantity };
    this.calcSector.scopes.forEach((sc, i) => {
      if (this.calcScopesSelected[i]) {
        const val = this.evaluateFormula(sc.formula, inputs);
        if      (i === 0) results.scope1 = val;
        else if (i === 1) results.scope2 = val;
        else if (i === 2) results.scope3 = val;
      }
    });
    results.total = Math.round((results.scope1 + results.scope2 + results.scope3) * 100) / 100;
    this.calcResults = results;
  }

  getCalcVariables(): ScopeVariable[] {
    if (!this.calcSector) return [];
    const map = new Map<string, any>();
    this.calcSector.scopes.forEach((sc, i) => {
      if (this.calcScopesSelected[i]) {
        const vars = (sc as any).vars || sc.variables || [];
        vars.forEach((v: any) => {
          if (v.key !== 'nb_appareils' && !map.has(v.key)) map.set(v.key, v);
        });
      }
    });
    return Array.from(map.values());
  }

  get calcScope1Title(): string { return this.calcSector?.scopes?.[0]?.title ?? ''; }
  get calcScope2Title(): string { return this.calcSector?.scopes?.[1]?.title ?? ''; }
  get calcScope3Title(): string { return this.calcSector?.scopes?.[2]?.title ?? ''; }

  getRange(key: string): ParamRange | null { return ADMIN_PARAM_RANGES[key] ?? null; }
  isOutOfRange(key: string, value: number): boolean {
    const r = ADMIN_PARAM_RANGES[key];
    if (!r) return false;
    return value < r.min || value > r.max;
  }

  setMenu(m: string): void { this.activeMenu = m; this.error = ''; this.success = ''; this.searchTerm = ''; }
  logout(): void            { this.authService.logout(); }
  trackById(_: number, item: any): number { return item?.id ?? _; }
  trackByIdx(i: number): number { return i; }
}