import { Component, inject, signal, ViewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { CarritoService } from '../services/carrito.service';
import { CaptchaComponent } from '../components/captcha/captcha.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CaptchaComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {
  @ViewChild(CaptchaComponent) captchaComponent?: CaptchaComponent;

  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly carrito = inject(CarritoService);
  private readonly router = inject(Router);

  readonly cargando = signal(false);
  readonly mensajeError = signal('');
  readonly mostrarPassword = signal(false);
  readonly mostrarCaptcha = signal(false);

  togglePassword(): void {
    this.mostrarPassword.update(show => !show);
  }

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    recaptchaToken: ['']
  });

  onCaptchaResolved(token: string): void {
    this.loginForm.patchValue({ recaptchaToken: token });
  }

  enviar(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.mensajeError.set('Completa los campos correctamente.');
      return;
    }

    if (this.mostrarCaptcha() && !this.loginForm.value.recaptchaToken) {
      this.mensajeError.set('Por favor, resuelve el CAPTCHA.');
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set('');

    this.auth.login(this.loginForm.getRawValue()).subscribe({
      next: () => {
        this.carrito.cargar().subscribe();
        this.router.navigate(['/catalogo']);
      },
      error: (error) => {
        this.cargando.set(false);
        const msg = this.obtenerMensajeError(error, 'Credenciales incorrectas o backend no disponible.');
        this.mensajeError.set(msg);

        // Si el mensaje del backend indica que requiere CAPTCHA
        if (msg.toLowerCase().includes('captcha')) {
          this.mostrarCaptcha.set(true);
        }
        
        // Resetear CAPTCHA si está visible para evitar reutilización de token
        if (this.mostrarCaptcha() && this.captchaComponent) {
          this.captchaComponent.reset();
          this.loginForm.patchValue({ recaptchaToken: '' });
        }
      },
      complete: () => this.cargando.set(false)
    });
  }

  private obtenerMensajeError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error && 'error' in error) {
      const apiError = (error as { error?: unknown }).error;
      if (typeof apiError === 'string') return apiError;
      if (typeof apiError === 'object' && apiError && 'error' in apiError) {
        return (apiError as { error: string }).error;
      }
    }

    return fallback;
  }
}
