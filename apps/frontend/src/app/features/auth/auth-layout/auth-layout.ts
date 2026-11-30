import { Component, input } from '@angular/core';
import { UpThemeToggle } from '../../../shared/ui';

@Component({
  selector: 'up-auth-layout',
  imports: [UpThemeToggle],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
