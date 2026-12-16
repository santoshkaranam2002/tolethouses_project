import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AppNotification } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';

/** Bell in the staff header: unread badge + latest notifications. Refreshes every 45 seconds. */
@Component({
  selector: 'ec-bell', standalone: true, imports: [Icon, RouterLink],
  templateUrl: './notification-bell.html', styleUrl: './notification-bell.scss'
})
export class NotificationBell implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);
  /** Where "See all" goes — '/agent/notifications' or '/admin/notifications'. */
  all = '/agent/notifications';
  open = signal(false);
  items = signal<AppNotification[]>([]);
  unread = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.all = this.router.url.startsWith('/admin') ? '/admin/notifications' : '/agent/notifications';
    this.load();
    this.timer = setInterval(() => this.load(), 45000);
  }
  ngOnDestroy() { clearInterval(this.timer); }

  load() {
    this.api.notifications().subscribe({ next: r => { this.items.set(r.items.slice(0, 8)); this.unread.set(r.unread); }, error: () => { /* keep the last list */ } });
  }
  toggle() { this.open.update(v => !v); if (this.open()) this.load(); }
  go(n: AppNotification) {
    this.open.set(false);
    if (!n.read) this.api.markRead(n.id).subscribe({ next: () => this.load() });
    if (n.link) this.router.navigateByUrl(n.link);
  }
  readAll() { this.api.markAllRead().subscribe({ next: () => this.load() }); }

  @HostListener('document:click', ['$event'])
  outside(e: Event) { if (!this.host.nativeElement.contains(e.target)) this.open.set(false); }
}
