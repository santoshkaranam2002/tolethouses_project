import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { MetaService } from '../../core/services/meta.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { Icon, CATEGORY_ICON } from '../../core/ui/icon/icon';
import { Logo } from '../logo/logo';

@Component({
  selector: 'ec-shell', standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  templateUrl: './shell.html', styleUrl: './shell.scss'
})
export class Shell {
  auth = inject(AuthService);
  meta = inject(MetaService);
  favs = inject(FavoritesService);
  private router = inject(Router);
  icon = CATEGORY_ICON;
  year = new Date().getFullYear();
  scrolled = signal(false);
  hidden = signal(false);
  open = signal(false);
  menu = signal(false);
  umenu = signal(false);
  initial = computed(() => (this.auth.user()?.name || '?').trim().charAt(0).toUpperCase());
  private lastY = 0;

  constructor() {
    this.meta.load();
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => { this.menu.set(false); this.umenu.set(false); this.open.set(false); });
    effect(() => document.body.classList.toggle('no-scroll', this.open()));
  }
  @HostListener('document:click')
  closeMenus() { this.menu.set(false); this.umenu.set(false); }
  @HostListener('window:scroll')
  onScroll() { this.scrolled.set(window.scrollY > 12); }
}
