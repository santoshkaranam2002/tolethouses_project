import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Icon } from '../../core/ui/icon/icon';
import { ConfirmHost } from '../../core/ui/confirm/confirm';
import { Logo } from '../../shared/logo/logo';
import { NotificationBell } from '../../shared/notification-bell/notification-bell';

@Component({
  selector: 'ec-agent-shell', standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ConfirmHost, Logo, NotificationBell],
  templateUrl: './agent-shell.html', styleUrl: './agent-shell.scss'
})
export class AgentShell {
  auth = inject(AuthService);
  tabs = [
    { path: '', label: 'Dashboard', icon: 'dash' },
    { path: 'properties', label: 'Properties', icon: 'home' },
    { path: 'enquiries', label: 'Enquiries', icon: 'inbox' },
    { path: 'visits', label: 'Visits', icon: 'calendar' },
    { path: 'bookings', label: 'Bookings', icon: 'key' },
    { path: 'agreements', label: 'Agreements', icon: 'file' },
  ];
}
