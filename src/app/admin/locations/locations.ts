import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { City } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';

@Component({
  selector: 'ec-admin-locations', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './locations.html', styleUrl: './locations.scss'
})
export class AdminLocations implements OnInit {
  private api = inject(ApiService);
  private meta = inject(MetaService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  cities = signal<City[] | null>(null);
  error = signal('');
  editing = signal<City | null | undefined>(undefined);
  saving = signal(false); formErr = signal('');
  tried = false;
  name = ''; state = ''; tagline = ''; areasText = ''; active = true;

  ngOnInit() { this.load(); }
  load() { this.error.set(''); this.api.cities(true).subscribe({ next: r => this.cities.set(r), error: e => this.error.set(e.message) }); }

  openForm(c: City | null) {
    this.tried = false; this.formErr.set('');
    this.name = c?.name ?? ''; this.state = c?.state ?? ''; this.tagline = c?.tagline ?? ''; this.areasText = (c?.areas ?? []).join('\n'); this.active = c?.active ?? true;
    this.editing.set(c);
  }
  save() {
    this.tried = true; this.formErr.set('');
    if (this.saving() || this.name.trim().length < 2) return;
    const body = { name: this.name.trim(), state: this.state.trim(), tagline: this.tagline.trim(), active: this.active, areas: this.areasText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean) };
    const c = this.editing();
    this.saving.set(true);
    (c ? this.api.updateCity(c.id, body) : this.api.addCity(body)).subscribe({
      next: () => { this.saving.set(false); this.editing.set(undefined); this.toast.success(c ? 'City updated' : 'City added — it’s now searchable'); this.load(); this.meta.load(true); },
      error: e => { this.saving.set(false); this.formErr.set(e.message); }
    });
  }
  toggle(c: City) {
    this.api.updateCity(c.id, { active: !c.active }).subscribe({
      next: () => { this.toast.success(c.active ? 'City hidden from customers' : 'City is live'); this.load(); this.meta.load(true); },
      error: e => this.toast.error(e.message)
    });
  }
  async remove(c: City) {
    if (!await this.confirm.open(`Delete ${c.name}?`, 'This only works for cities with no listings. Otherwise hide it instead.', 'Delete city', true)) return;
    this.api.deleteCity(c.id).subscribe({
      next: () => { this.toast.success('City deleted'); this.load(); this.meta.load(true); },
      error: e => this.toast.error(e.message)
    });
  }
}
