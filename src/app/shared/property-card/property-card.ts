import { Component, OnDestroy, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Property } from '../../core/models';
import { FavoritesService } from '../../core/services/favorites.service';
import { ToastService } from '../../core/services/toast.service';
import { Icon, CATEGORY_ICON } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { rupees, unitOf } from '../../core/format';

@Component({
  selector: 'ec-card', standalone: true,
  imports: [RouterLink, DecimalPipe, Icon, Img],
  templateUrl: './property-card.html', styleUrl: './property-card.scss'
})
export class Card implements OnDestroy {
  p = input.required<Property>();
  favs = inject(FavoritesService);
  private toast = inject(ToastService);
  icons = CATEGORY_ICON;
  idx = signal(0);
  money = rupees; unit = unitOf;
  private timer: any;

  imgs() { return this.p().images.slice(0, 5); }

  startCycle() {
    if (this.imgs().length < 2 || this.timer) return;
    this.idx.set(1);
    this.timer = setInterval(() => this.idx.update(i => (i + 1) % this.imgs().length), 1300);
  }
  stopCycle() { clearInterval(this.timer); this.timer = null; this.idx.set(0); }
  ngOnDestroy() { clearInterval(this.timer); }

  toggle(e: Event) {
    e.preventDefault(); e.stopPropagation();
    const on = this.favs.toggle(this.p().id);
    this.toast.info(on ? 'Saved to your shortlist' : 'Removed from saved');
  }
}
