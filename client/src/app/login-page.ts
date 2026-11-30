import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SessionService } from './session.service';
import { errorMessage } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="login-page">
      <section class="login-card">
        <div class="login-brand"><span class="brand-mark">✦</span></div>
        <div class="eyebrow centered">MESA DE SERVICIO</div>
        <h1>Bienvenido de nuevo</h1>
        <p class="login-subtitle">Ingresa a tu espacio de soporte TI</p>
        @if (error()) { <div class="message error">{{ error() }}</div> }
        <form (ngSubmit)="submit()" class="form-stack">
          <label for="email">Correo electrónico</label>
          <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="nombre@empresa.com" autocomplete="username" required autofocus>
          <label for="password">Contraseña</label>
          <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="Tu contraseña" autocomplete="current-password" required>
          <button class="button primary full-width" type="submit" [disabled]="loading()">{{ loading() ? 'Ingresando…' : 'Iniciar sesión →' }}</button>
        </form>
        <div class="login-note"><span class="secure-dot"></span> Acceso protegido · Tus datos están seguros</div>
      </section>
    </main>
  `,
  styles: [`
    .login-page { display:grid; min-height:100vh; place-items:center; padding:24px; background:radial-gradient(ellipse at 50% 35%,#fff 0%,#f6f9fd 52%,#eaf1fa 100%); }
    .login-card { width:min(100%,410px); padding:34px 38px 25px; border:1px solid #e2e8f0; border-top:3px solid var(--blue); border-radius:12px; background:white; box-shadow:0 20px 60px rgba(37,68,109,.1); }
    .login-brand { display:grid; justify-items:center; margin-bottom:19px; }
    .brand-mark { display:grid; width:47px; height:47px; place-items:center; border:1.5px solid #c2d7f0; border-radius:50%; color:var(--blue); font-size:27px; }
    .centered { text-align:center; }
    h1 { margin:7px 0 5px; color:#24354b; font:750 21px Manrope,sans-serif; text-align:center; }
    .login-subtitle { margin:0 0 25px; color:#8491a2; font-size:11px; text-align:center; }
    .form-stack { display:flex; flex-direction:column; gap:9px; }
    label { margin-top:5px; color:#42536a; font-size:11px; font-weight:700; }
    input { min-height:42px; padding:0 12px; border:1px solid #e0e6ee; border-radius:7px; outline:none; font:inherit; font-size:12px; }
    input:focus { border-color:#7eaddf; box-shadow:0 0 0 3px rgba(74,137,205,.1); }
    .login-note { display:flex; align-items:center; justify-content:center; gap:7px; margin-top:22px; padding-top:17px; border-top:1px solid #eff2f5; color:#97a2af; font-size:10px; }
    .secure-dot { width:7px; height:7px; border-radius:50%; background:#38a675; }
    @media(max-width:480px) { .login-card { padding:30px 24px 23px; } }
  `],
})
export class LoginPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected email = '';
  protected password = '';
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected submit(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.session.login(this.email, this.password).subscribe({
      next: () => void this.router.navigate(['/']),
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }
}
