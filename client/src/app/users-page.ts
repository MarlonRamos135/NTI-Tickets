import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from './api.service';
import { User, UserRole } from './models';
import { errorMessage, initials, roleOptions } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule],
  templateUrl: './users-page.html',
})
export class UsersPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly users = signal<User[]>([]);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly saving = signal(false);
  protected readonly search = signal('');
  protected readonly editorOpen = signal(false);
  protected readonly passwordVisible = signal(false);
  protected readonly roleOptions = roleOptions;
  protected readonly initials = initials;
  protected editingId: number | undefined;
  protected form = this.emptyForm();

  ngOnInit(): void {
    this.load();
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.load();
  }

  protected edit(user?: User): void {
    this.passwordVisible.set(false);
    this.editingId = user?.id;
    this.form = user
      ? {
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          password: '',
          role: user.role,
          isActive: user.isActive,
        }
      : this.emptyForm();
    this.notice.set('');
    this.editorOpen.set(true);
    this.error.set('');
  }

  protected closeEditor(): void {
    this.passwordVisible.set(false);
    this.error.set('');
    this.editorOpen.set(false);
    this.editingId = undefined;
  }

  protected save(): void {
    if (this.saving()) return;
    this.notice.set('');
    this.saving.set(true);
    this.error.set('');
    this.api.saveUser(this.form, this.editingId).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeEditor();
        this.notice.set('Usuario guardado correctamente.');
        this.load();
      },
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.saving.set(false);
      },
    });
  }

  protected toggle(user: User): void {
    this.error.set('');
    this.notice.set('');
    this.api.saveUser({
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: !user.isActive,
    }, user.id).subscribe({
      next: () => {
        this.notice.set(user.isActive ? 'Usuario desactivado.' : 'Usuario activado.');
        this.load();
      },
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  private load(): void {
    this.api.users(this.search()).subscribe({
      next: (users) => this.users.set(users),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  private emptyForm(): {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: UserRole;
    isActive: boolean;
  } {
    return { firstName: '', lastName: '', email: '', password: '', role: 'end_user', isActive: true };
  }
}
