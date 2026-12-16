import { Component, DestroyRef, HostListener, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { ApiService } from '../../core/services/api.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { ToastService } from '../../core/services/toast.service';
import { Property } from '../../core/models';
import { AMENITY_ICON, CATEGORY_ICON, Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { RevealDirective } from '../../core/directives/motion';
import { rupees, unitOf, waLink } from '../../core/format';
import { Card } from '../../shared/property-card/property-card';

@Component({
  selector: 'ec-details', standalone: true,
  imports: [RouterLink, FormsModule, Icon, Img, Card, RevealDirective],
  templateUrl: './details.html', styleUrl: './details.scss'
})
export class Details {
  id = input.required<string>();
  private api = inject(ApiService);
  private san = inject(DomSanitizer);
  private toast = inject(ToastService);
  favs = inject(FavoritesService);
  icons = CATEGORY_ICON; amenIcon = AMENITY_ICON; money = rupees; unit = unitOf; min = Math.min;

  p = signal<Property | null>(null);
  loading = signal(true);
  error = signal('');
  notFound = signal(false);
  similar = signal<Property[]>([]);
  more = signal(false);
  lb = signal<number | null>(null);
  swipeIdx = signal(0);
  sent = signal(false);
  sending = signal(false);
  tried = signal(false);
  formError = signal('');
  tx = 0;

  name = ''; phone = ''; message = '';

  imgs = computed(() => this.p()?.images ?? []);
  shown = computed(() => { const n = this.imgs().length; return this.imgs().slice(0, n >= 5 ? 5 : n === 4 ? 4 : n); });
  paras = computed(() => (this.p()?.description || '').split(/\n{1,}/).map(s => s.trim()).filter(Boolean));
  long = computed(() => (this.p()?.description || '').length > 380);
  nameBad = () => this.name.trim().length < 2;
  phoneBad = () => { const d = this.phone.replace(/\D/g, ''); return d.length < 7 || d.length > 15; };
  mapUrl = computed(() => {
    const h = this.p(); if (!h || h.latitude == null || h.longitude == null) return null;
    const d = 0.006, { latitude: la, longitude: lo } = h;
    return this.san.bypassSecurityTrustResourceUrl(`https://www.openstreetmap.org/export/embed.html?bbox=${lo - d},${la - d},${lo + d},${la + d}&layer=mapnik&marker=${la},${lo}`);
  });

  constructor() {
    effect(() => { const id = this.id(); untracked(() => this.fetch(id)); });
    effect(() => document.body.classList.toggle('no-scroll', this.lb() !== null));
    effect(() => document.body.classList.toggle('has-mbar', !!this.p()));
    inject(DestroyRef).onDestroy(() => document.body.classList.remove('no-scroll', 'has-mbar'));
  }

  fetch(raw: string = this.id()) {
    const id = Number(raw);
    this.loading.set(true); this.error.set(''); this.notFound.set(false); this.sent.set(false); this.tried.set(false);
    if (!Number.isInteger(id)) { this.loading.set(false); this.notFound.set(true); this.error.set('That link doesn’t look right.'); return; }
    this.api.property(id).subscribe({
      next: h => {
        if (!h) { this.notFound.set(true); this.error.set('We couldn’t find this home. It may have been removed.'); this.loading.set(false); return; }
        this.p.set(h); this.loading.set(false);
        document.title = `${h.title} — EstateCraft`;
        this.message = `Hi, I’m interested in “${h.title}”. Please share more details and a good time to visit.`;
        this.api.properties({ category: h.category, city: h.city }, 5).subscribe({ next: r => this.similar.set(r.items.filter(x => x.id !== h.id).slice(0, 4)), error: () => this.similar.set([]) });
      },
      error: e => { this.notFound.set(e.status === 404); this.error.set(e.status === 404 ? 'We couldn’t find this home. It may have been removed.' : e.message); this.loading.set(false); }
    });
  }

  submit(h: Property) {
    this.tried.set(true); this.formError.set('');
    if (this.sending() || this.nameBad() || this.phoneBad()) return;
    this.sending.set(true);
    this.api.addEnquiry({ propertyId: h.id, name: this.name.trim(), phone: this.phone.trim(), message: this.message.trim() }).subscribe({
      next: () => { this.sending.set(false); this.sent.set(true); this.toast.success('Enquiry sent — the owner’s team will contact you.'); },
      error: e => { this.sending.set(false); this.formError.set(e.message); }
    });
  }
  jump(e: Event) { e.preventDefault(); document.querySelector('.box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

  save(h: Property) { const on = this.favs.toggle(h.id); this.toast.info(on ? 'Saved to your shortlist' : 'Removed from saved'); }
  async share(h: Property) {
    const url = location.href;
    try {
      if (navigator.share) { await navigator.share({ title: h.title, url }); return; }
      await navigator.clipboard.writeText(url); this.toast.success('Link copied to clipboard');
    } catch { /* user cancelled */ }
  }
  wa(h: Property) { return waLink(h.ownerPhone, `Hi, I’m interested in "${h.title}" (${location.href})`); }
  gmaps(h: Property) {
    const q = h.latitude != null && h.longitude != null ? `${h.latitude},${h.longitude}` : encodeURIComponent(`${h.location} ${h.city}`);
    return `https://www.google.com/maps/search/?api=1&query=${q}`;
  }

  // gallery / lightbox
  openLb(i: number) { this.lb.set(i); }
  closeLb() { this.lb.set(null); }
  step(d: number) { const n = this.imgs().length; if (n) this.lb.update(i => i === null ? i : (i + d + n) % n); }
  near(i: number) { const c = this.lb(); const n = this.imgs().length; if (c === null) return false; const diff = Math.abs(i - c); return diff <= 1 || diff >= n - 1; }
  swipeEnd(e: TouchEvent) { const dx = e.changedTouches[0].clientX - this.tx; if (Math.abs(dx) > 50) this.step(dx < 0 ? 1 : -1); }
  onSwipe(e: Event) { const el = e.target as HTMLElement; this.swipeIdx.set(Math.round(el.scrollLeft / (el.clientWidth || 1))); }
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (this.lb() === null) return;
    if (e.key === 'Escape') this.closeLb();
    else if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
  }
}
