import { Component, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Icon } from '../../core/ui/icon/icon';
import { Logo } from '../../shared/logo/logo';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Component({
  selector: 'ec-auth', standalone: true, imports: [FormsModule, RouterLink, Icon, Logo],
  templateUrl: './auth.html', styleUrl: './auth.scss'
})
export class Auth {
  mode = input<'login' | 'signup'>('login');
  auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  signup = computed(() => (this.route.snapshot.data['mode'] ?? this.mode()) === 'signup');

  role = signal<'agent' | 'admin'>(this.route.snapshot.queryParamMap.get('role') === 'admin' || this.route.snapshot.data['mode'] === 'signup' ? 'admin' : 'agent');
  expired = signal(this.route.snapshot.queryParamMap.has('expired'));
  busy = signal(false);
  error = signal('');
  tried = signal(false);
  show = signal(false);
  name = ''; phone = ''; email = ''; password = '';

  emailBad = () => !EMAIL.test(this.email.trim());
  pwBad = () => this.signup() ? this.password.length < 6 : this.password.length < 1;
  phoneBad = () => !!this.phone.trim() && !/^[0-9+()\-\s]{7,20}$/.test(this.phone.trim());

  /** Someone already signed in who opened the login page: let them switch account or go back to their dashboard. */
  switchAccount() { this.auth.logout(false); }

  submit() {
    this.tried.set(true); this.error.set('');
    if (this.busy() || this.emailBad() || this.pwBad() || (this.signup() && (this.name.trim().length < 2 || this.phoneBad()))) return;
    this.busy.set(true);
    const email = this.email.trim().toLowerCase();
    const req = this.signup()
      ? this.auth.signup({ name: this.name.trim(), phone: this.phone.trim(), email, password: this.password, role: this.role() })
      : this.auth.login(email, this.password, this.role());
    req.subscribe({
      next: s => {
        this.busy.set(false);
        this.toast.success(this.signup() ? `Welcome to EstateCraft, ${s.name.split(' ')[0]}!` : `Welcome back, ${s.name.split(' ')[0]}`);
        const next = this.route.snapshot.queryParamMap.get('next');
        this.router.navigateByUrl(next && next.startsWith('/' + s.role) ? next : (s.role === 'admin' ? '/admin' : '/agent'));
      },
      error: e => { this.busy.set(false); this.error.set(e.message); }
    });
  }
}
