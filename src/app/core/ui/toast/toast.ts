import { Component, inject } from '@angular/core';
import { ToastService } from '../../services/toast.service';
import { Icon } from '../icon/icon';

@Component({
  selector: 'ec-toasts', standalone: true, imports: [Icon],
  templateUrl: './toast.html', styleUrl: './toast.scss'
})
export class Toasts { toast = inject(ToastService); }
