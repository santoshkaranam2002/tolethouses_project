import { Component, Injectable, inject, signal } from '@angular/core';
import { Icon } from '../icon/icon';

interface Ask { title: string; body: string; confirm: string; danger: boolean; resolve: (ok: boolean) => void; }

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly ask = signal<Ask | null>(null);
  open(title: string, body: string, confirm = 'Confirm', danger = false): Promise<boolean> {
    return new Promise(resolve => this.ask.set({ title, body, confirm, danger, resolve }));
  }
  answer(ok: boolean) { this.ask()?.resolve(ok); this.ask.set(null); }
}

@Component({
  selector: 'ec-confirm', standalone: true, imports: [Icon],
  templateUrl: './confirm.html', styleUrl: './confirm.scss'
})
export class ConfirmHost { svc = inject(ConfirmService); }
