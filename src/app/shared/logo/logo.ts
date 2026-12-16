import { Component, input } from '@angular/core';

@Component({
  selector: 'ec-logo', standalone: true,
  templateUrl: './logo.html', styleUrl: './logo.scss'
})
export class Logo { size = input(30); dark = input(false); }
