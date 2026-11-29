import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'up-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly auth = inject(AuthService);
  protected readonly user = this.auth.currentUser;

  protected logout(): void {
    this.auth.logout().subscribe({
      complete: () => undefined,
    });
  }
}
