import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RolUsuario } from '../models/api.models';
import { AuthService } from '../services/auth.service';
import { CaptchaComponent } from '../components/captcha/captcha.component';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CaptchaComponent],
  templateUrl: './registro.html',
  styleUrl: './registro.scss'
})
export class RegistroComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cargando = signal(false);
  readonly mensaje = signal('');
  readonly mensajeError = signal('');
  readonly mostrarPassword = signal(false);

  // Checks visuales de contraseña
  readonly tieneMinimo8 = signal(false);
  readonly tieneMayuscula = signal(false);
  readonly tieneMinuscula = signal(false);
  readonly tieneNumero = signal(false);
  readonly tieneEspecial = signal(false);

  readonly registroForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&/\\\-_])[A-Za-z\d@$!%*?&/\\\-_]{8,}$/)
    ]],
    recaptchaToken: ['', Validators.required]
  });

  constructor() {
    this.registroForm.controls.password.valueChanges.subscribe(val => {
      this.tieneMinimo8.set(val.length >= 8);
      this.tieneMayuscula.set(/[A-Z]/.test(val));
      this.tieneMinuscula.set(/[a-z]/.test(val));
      this.tieneNumero.set(/\d/.test(val));
      this.tieneEspecial.set(/[@$!%*?&/\\\-_]/.test(val));
    });
  }

  togglePassword(): void {
    this.mostrarPassword.update(show => !show);
  }

  onCaptchaResolved(token: string): void {
    this.registroForm.patchValue({ recaptchaToken: token });
  }

  registrar(): void {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      this.mensajeError.set('Completa todos los campos requeridos y resuelve el CAPTCHA.');
      return;
    }

    this.cargando.set(true);
    this.mensaje.set('');
    this.mensajeError.set('');

    const formValues = this.registroForm.getRawValue();
    const payload = { ...formValues, rol: 'CLIENTE' as const };

    this.auth.register(payload).subscribe({
      next: (respuesta) => {
        this.mensaje.set(respuesta || 'Usuario registrado correctamente.');
        setTimeout(() => this.router.navigate(['/login']), 700);
      },
      error: (error) => {
        this.cargando.set(false);
        this.mensajeError.set(this.obtenerMensajeError(error, 'No se pudo registrar el usuario.'));
      },
      complete: () => this.cargando.set(false)
    });
  }

  private obtenerMensajeError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error && 'error' in error) {
      const apiError = (error as { error?: unknown }).error;
      if (typeof apiError === 'string') return apiError;
    }

    return fallback;
  }
}
