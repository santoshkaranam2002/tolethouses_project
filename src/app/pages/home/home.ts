import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { Category, Property } from '../../core/models';
import { Icon, CATEGORY_ICON } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { RevealDirective } from '../../core/directives/motion';
import { rupees, unitOf } from '../../core/format';
import { Card } from '../../shared/property-card/property-card';
import { CardSkeleton } from '../../shared/card-skeleton/card-skeleton';
import { Router } from '@angular/router';
import { LocationService } from '../../core/services/location.service';
import { ToastService } from '../../core/services/toast.service';
import { SearchBar } from '../../shared/search-bar/search-bar';

@Component({
  selector: 'ec-home', standalone: true,
  imports: [RouterLink, Icon, Img, Card, CardSkeleton, SearchBar, RevealDirective],
  templateUrl: './home.html', styleUrl: './home.scss'
})
export class Home implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private metaSvc = inject(MetaService);
  private router = inject(Router);
  private where = inject(LocationService);
  private toast = inject(ToastService);
  icons = CATEGORY_ICON;
  money = rupees; unit = unitOf;
  why = [
    { i: 'image', t: 'Real homes, real photos', d: 'Every listing is added by our team with photos taken at the property — what you see is what you get.' },
    { i: 'shield', t: 'Honest rent', d: 'Monthly rent is shown up front. No hidden brokerage lines or surprise fees.' },
    { i: 'chat', t: 'A person answers', d: 'Send an enquiry — no sign-up needed — and the agent for that home gets back to you directly.' },
  ];

  all = signal<Property[]>([]);
  loading = signal(true);
  error = signal('');
  slide = signal(0);
  private timer: any;

  cats = computed<Category[]>(() => this.metaSvc.categories());
  cityName = computed(() => this.metaSvc.cities()[0]?.name ?? '');
  heroList = computed(() => this.all().filter(p => p.images.length).slice(0, 5));
  cur = computed(() => this.heroList()[this.slide()] ?? this.all()[0]);
  featured = computed(() => this.all().slice(0, 6));
  catImg = computed(() => {
    const m: Record<string, string> = {};
    for (const p of this.all()) if (p.images.length && !m[p.category]) m[p.category] = p.images[0];
    return m;
  });
  localities = computed(() => this.metaSvc.cities().flatMap(c => c.areas.map(a => ({ city: c.name, area: a }))).slice(0, 18));

  ngOnInit() { this.metaSvc.load(); this.load(); }
  ngOnDestroy() { clearInterval(this.timer); }

  load() {
    this.loading.set(true); this.error.set('');
    this.api.properties({}, 40).subscribe({
      next: r => {
        this.all.set(r.items); this.loading.set(false);
        clearInterval(this.timer);
        if (this.heroList().length > 1) this.timer = setInterval(() => this.slide.update(i => (i + 1) % this.heroList().length), 5200);
      },
      error: e => { this.error.set(e.message); this.loading.set(false); }
    });
  }
  go(i: number) { this.slide.set(i); }
  nearby() {
    this.where.locate().then(p => this.router.navigate(['/homes'], { queryParams: { lat: p.lat, lng: p.lng } })).catch(e => this.toast.error(e.message));
  }
}
