import { Component, computed, inject, input, output, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { LocationService } from '../../core/services/location.service';
import { Property } from '../../core/models';
import { AMENITY_ICON, Icon } from '../../core/ui/icon/icon';

const MAX_PHOTOS = 12;
const MAX_MB = 6;

@Component({
  selector: 'ec-property-form', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './property-form.html', styleUrl: './property-form.scss'
})
export class PropertyForm implements OnInit {
  property = input<Property | null>(null);
  close = output<void>();
  saved = output<Property>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  private where = inject(LocationService);
  meta = inject(MetaService);
  icons = AMENITY_ICON; max = MAX_PHOTOS; mb = MAX_MB;

  useMyLocation() {
    this.where.locate().then(p => { this.f.latitude = Number(p.lat); this.f.longitude = Number(p.lng); }).catch(e => this.toast.error(e.message));
  }

  edit = computed(() => !!this.property());
  isAdmin = computed(() => this.auth.isAdmin());
  /** Text on the save button — an agent "submits" (the admin approves), an admin simply publishes. */
  label = computed(() => {
    if (this.isAdmin()) return this.edit() ? 'Save changes' : 'Publish property';
    return this.property()?.approvalStatus === 'Rejected' ? 'Save & resubmit' : this.edit() ? 'Save & send for approval' : 'Submit for approval';
  });
  f: any = { title: '', category: 'flat-apartment', price: null, city: '', location: '', beds: 1, baths: 1, area: null, floor: '', furnishing: 'Unfurnished', status: 'Available', description: '', latitude: null, longitude: null, featured: false, landlordName: '', landlordPhone: '' };
  amenities = signal<string[]>([]);
  existing = signal<string[]>([]);
  removed = signal<string[]>([]);
  newFiles = signal<{ file: File; url: string }[]>([]);
  tried = signal(false); saving = signal(false); serverErr = signal(''); photoErr = signal('');
  existingKept = computed(() => this.existing().filter(u => !this.removed().includes(u)));
  totalPhotos = computed(() => this.existingKept().length + this.newFiles().length);
  areas = computed(() => this.meta.areasOf(this.f.city));

  ngOnInit() {
    this.meta.load();
    const p = this.property();
    if (p) {
      this.f = { title: p.title, category: p.category, price: p.price, city: p.city, location: p.location, beds: p.beds, baths: p.baths, area: p.area, floor: p.floor === '—' ? '' : p.floor, furnishing: p.furnishing, status: p.status, description: p.description, latitude: p.latitude, longitude: p.longitude, featured: p.featured, landlordName: p.landlordName, landlordPhone: p.landlordPhone };
      this.amenities.set([...p.amenities]); this.existing.set([...p.images]);
    } else if (this.meta.cities().length === 1) this.f.city = this.meta.cities()[0].name;
  }

  has(a: string) { return this.amenities().includes(a); }
  toggle(a: string) { this.amenities.update(l => l.includes(a) ? l.filter(x => x !== a) : [...l, a]); }
  removeExisting(u: string) { this.removed.update(l => [...l, u]); }
  removeNew(n: { url: string }) { URL.revokeObjectURL(n.url); this.newFiles.update(l => l.filter(x => x.url !== n.url)); }

  pick(ev: Event) {
    const input = ev.target as HTMLInputElement; this.photoErr.set('');
    const ok: { file: File; url: string }[] = [];
    for (const file of Array.from(input.files ?? [])) {
      if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) { this.photoErr.set(`“${file.name}” isn’t a JPG, PNG, WebP or AVIF image.`); continue; }
      if (file.size > MAX_MB * 1024 * 1024) { this.photoErr.set(`“${file.name}” is larger than ${MAX_MB} MB.`); continue; }
      if (this.totalPhotos() + ok.length >= MAX_PHOTOS) { this.photoErr.set(`You can add up to ${MAX_PHOTOS} photos.`); break; }
      ok.push({ file, url: URL.createObjectURL(file) });
    }
    this.newFiles.update(l => [...l, ...ok]);
    input.value = '';
  }

  err(field: string): string {
    const f = this.f;
    switch (field) {
      case 'title': return (f.title || '').trim().length < 3 ? 'Enter a title (at least 3 characters).' : '';
      case 'price': return !(Number(f.price) > 0) ? 'Enter the monthly rent.' : '';
      case 'city': return !f.city ? 'Choose a city.' : '';
      case 'latitude': return f.latitude !== null && f.latitude !== '' && (Number(f.latitude) < -90 || Number(f.latitude) > 90) ? 'Latitude must be between -90 and 90.' : '';
      case 'longitude': return f.longitude !== null && f.longitude !== '' && (Number(f.longitude) < -180 || Number(f.longitude) > 180) ? 'Longitude must be between -180 and 180.' : '';
    }
    return '';
  }

  save() {
    this.tried.set(true); this.serverErr.set('');
    if (this.saving() || ['title', 'price', 'city', 'latitude', 'longitude'].some(k => this.err(k))) return;
    const f = this.f;
    if (f.latitude !== null && f.latitude !== '' && f.longitude !== null && f.longitude !== '') { this.send(); return; }
    // No map position typed: look one up from the locality + city so the home shows up in customers' "Nearby" search.
    this.saving.set(true);
    this.geocode().then(p => { if (p) { f.latitude = p.lat; f.longitude = p.lng; } }).finally(() => { this.saving.set(false); this.send(); });
  }

  private async geocode(): Promise<{ lat: number; lng: number } | null> {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 4000);
    try {
      const q = [this.f.location, this.f.city, 'India'].filter(Boolean).join(', ');
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q), { signal: ctl.signal });
      const d = await r.json();
      return d?.[0] ? { lat: +Number(d[0].lat).toFixed(6), lng: +Number(d[0].lon).toFixed(6) } : null;
    } catch { return null; } finally { clearTimeout(timer); }
  }

  private send() {
    const f = this.f, fd = new FormData();
    const put = (k: string, v: unknown) => fd.append(k, v === null || v === undefined ? '' : String(v));
    put('title', f.title.trim()); put('category', f.category); put('price', f.price); put('city', f.city); put('location', (f.location || '').trim());
    put('beds', f.beds ?? 0); put('baths', f.baths ?? 0); put('area', f.area ?? 0); put('floor', (f.floor || '').trim() || '—');
    put('furnishing', f.furnishing); put('status', f.status); put('landlordName', (f.landlordName || '').trim()); put('landlordPhone', (f.landlordPhone || '').trim()); put('description', (f.description || '').trim()); put('featured', !!f.featured);
    put('latitude', f.latitude === '' ? null : f.latitude); put('longitude', f.longitude === '' ? null : f.longitude);
    fd.append('amenities', JSON.stringify(this.amenities()));
    if (this.removed().length) fd.append('removeImages', JSON.stringify(this.removed()));
    for (const n of this.newFiles()) fd.append('images', n.file, n.file.name);

    this.saving.set(true);
    const p = this.property();
    (p ? this.api.updateProperty(p.id, fd) : this.api.addProperty(fd)).subscribe({
      next: r => { this.saving.set(false); this.toast.success(this.isAdmin() ? (p ? 'Property updated' : 'Property published') : (p ? 'Saved — sent to the admin for approval' : 'Submitted — waiting for the admin’s approval')); this.newFiles().forEach(n => URL.revokeObjectURL(n.url)); this.saved.emit(r); },
      error: e => { this.saving.set(false); this.serverErr.set(e.message); }
    });
  }
}
