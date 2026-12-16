import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toasts } from './core/ui/toast/toast';

@Component({
  selector: 'app-root', standalone: true, imports: [RouterOutlet, Toasts],
  templateUrl: './app.html'
})
export class App {}
