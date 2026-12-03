import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from './api.service';
import { Service, ServiceCategory, isManager } from './models';
import { SessionService } from './session.service';
import { errorMessage } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './services-page.html',
})
export class ServicesPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly session = inject(SessionService);
  protected readonly services = signal<Service[]>([]);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly saving = signal(false);
  protected readonly search = signal('');
  protected readonly editorOpen = signal(false);
  protected editingId: number | undefined;
  protected form = this.emptyForm();

  ngOnInit(): void {
    this.load();
  }

  protected canManage(): boolean {
    const role = this.session.user()?.role;
    return role ? isManager(role) : false;
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.load();
  }

  protected edit(service?: Service): void {
    this.editingId = service?.id;
    this.form = service
      ? { name: service.name, description: service.description, category: service.category, isActive: service.isActive }
      : this.emptyForm();
    this.editorOpen.set(true);
    this.error.set('');
    this.notice.set('');
  }

  protected closeEditor(): void {
    this.error.set('');
    this.editorOpen.set(false);
    this.editingId = undefined;
  }

  protected save(): void {
    if (this.saving()) return;
    this.notice.set('');
    this.saving.set(true);
    this.error.set('');
    this.api.saveService(this.form, this.editingId).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeEditor();
        this.notice.set('Servicio guardado correctamente.');
        this.load();
      },
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.saving.set(false);
      },
    });
  }

  protected toggle(service: Service): void {
    this.error.set('');
    this.notice.set('');
    this.api.saveService({ ...service, isActive: !service.isActive }, service.id).subscribe({
      next: () => {
        this.notice.set(service.isActive ? 'Servicio archivado.' : 'Servicio activado.');
        this.load();
      },
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected remove(service: Service): void {
    if (!this.canManage() || !confirm(`¿Eliminar definitivamente ${service.name}?`)) return;
    this.error.set('');
    this.notice.set('');
    this.api.deleteService(service.id).subscribe({
      next: () => {
        this.notice.set('Servicio eliminado correctamente.');
        this.load();
      },
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected categoryLabel(category: ServiceCategory): string {
    return { infrastructure: 'Infraestructura', applications: 'Aplicaciones', support: 'Soporte' }[category];
  }

  protected serviceIcon(category: ServiceCategory): string {
    return { infrastructure: '⌘', applications: '▦', support: '♧' }[category];
  }

  private load(): void {
    this.api.services(this.search()).subscribe({
      next: (services) => this.services.set(services),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  private emptyForm(): {
    name: string;
    description: string;
    category: ServiceCategory;
    isActive: boolean;
  } {
    return { name: '', description: '', category: 'infrastructure', isActive: true };
  }
}
