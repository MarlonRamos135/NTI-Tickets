import { Component, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { isManager } from './models';
import { SessionService } from './session.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly session = inject(SessionService);
  protected readonly router = inject(Router);
  protected isLogin = this.router.url.startsWith('/login');

  ngOnInit(): void {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      this.isLogin = (event as NavigationEnd).urlAfterRedirects.startsWith('/login');
    });
  }

  protected canManage(): boolean {
    const role = this.session.user()?.role;
    return role ? isManager(role) : false;
  }

  protected isAdmin(): boolean {
    return this.session.user()?.role === 'administrator';
  }
}
