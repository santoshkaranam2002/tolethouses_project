import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AppNotification } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';

/** Full notification list — used by both /agent/notifications and /admin/notifications. */
@Component({
  selector: 'ec-notifications', standalone: true, imports: [Icon],
  templateUrl: './notifications.html', styleUrl: './notifications.scss'
})
export class Notifications implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  items = signal<AppNotification[] | null>(null);
  unread = signal(0);
  error = signal('');
  icon: Record<string, string> = { approval: 'check', rejection: 'alert', review: 'clipboard', enquiry: 'inbox', visit: 'calendar', booking: 'key', agreement: 'file' };

  ngOnInit() { this.load(); }
  load() {
    this.error.set('');
    this.api.notifications().subscribe({ next: r => { this.items.set(r.items); this.unread.set(r.unread); }, error: e => this.error.set(e.message) });
  }
  open(n: AppNotification) {
    if (!n.read) this.api.markRead(n.id).subscribe({ next: () => this.load() });
    if (n.link) this.router.navigateByUrl(n.link);
  }
  readAll() { this.api.markAllRead().subscribe({ next: () => this.load() }); }
}
