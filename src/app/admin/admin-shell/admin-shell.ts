import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Icon } from '../../core/ui/icon/icon';
import { ConfirmHost } from '../../core/ui/confirm/confirm';
import { Logo } from '../../shared/logo/logo';
import { NotificationBell } from '../../shared/notification-bell/notification-bell';

@Component({
  selector: 'ec-admin-shell', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ConfirmHost, Logo, NotificationBell],
  templateUrl: './admin-shell.html', styleUrl: './admin-shell.scss'
})
export class AdminShell {
  auth = inject(AuthService);
  tabs = [
    { path: '', label: 'Overview', icon: 'dash' }, { path: 'properties', label: 'Properties', icon: 'home' },
    { path: 'approvals', label: 'Approvals', icon: 'clipboard' }, { path: 'agreements', label: 'Agreements', icon: 'file' }, { path: 'agents', label: 'Agents', icon: 'users' },
    { path: 'enquiries', label: 'Enquiries', icon: 'inbox' }, { path: 'locations', label: 'Locations', icon: 'pin' },
  ];
}
