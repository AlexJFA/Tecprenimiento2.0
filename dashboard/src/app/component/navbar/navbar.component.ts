import { Component, inject, OnInit } from '@angular/core';
import { AuthenticationService } from '../../services/authentication.service';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterModule,
  RouterOutlet,
} from '@angular/router';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import swal from 'sweetalert';
import { HttpClientModule } from '@angular/common/http';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    RouterModule,
    ReactiveFormsModule,
  ],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
  providers: [HttpClientModule],
})
export class NavbarComponent implements OnInit {
  // declare a variable to store the login status
  public isLogged: boolean = localStorage.getItem('tokenAdmin') ? true : false;

  // inject the AuthenticationService and Router services
  public authenticationService = inject(AuthenticationService);

  // inject the Router service
  public router = inject(Router);

  public userAdmin: FormGroup = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', Validators.required),
  });

  ngOnInit(): void {}

  /**
   * Logs in a user with the provided email and password.
   * @param email The user's email.
   * @param password The user's password.
   * @returns An Observable that emits a Client object.
   */
  // login the user
  login() {
    if (!this.validCredentials()) {
      return;
    }

    const email = `${this.userAdmin.value.email}`.trim();
    const password = `${this.userAdmin.value.password}`;

    // call the login method of the AuthenticationService
    this.authenticationService.login(email, password).subscribe({
      next: (data: any) => {
        // show a sweet alert with the response from the backend
        swal({
          title: `${data?.title || 'Exito'}`,
          text: `${data?.message || 'Usuario autenticado'}`,
          icon: `${data?.status || 'success'}`,
          buttons: [false],
          timer: 3000,
        });

        // if the response contains a token, navigate to the clients page
        if (data?.token) {
          this.isLogged = true;
          this.router.navigate(['/clients']);
        }
      },
      error: (err) => {
        const message = err?.error?.message || 'No se pudo iniciar sesión';

        swal({
          title: 'Error',
          text: `${message}`,
          icon: 'error',
          buttons: [false],
          timer: 3000,
        });
      },
    });
  }

  register() {
    if (!this.validCredentials()) {
      return;
    }

    const email = `${this.userAdmin.value.email}`.trim();
    const password = `${this.userAdmin.value.password}`;

    // call the register method of the AuthenticationService
    this.authenticationService.register(email, password).subscribe({
      next: (data: any) => {
        // show a sweet alert with the response from the backend
        swal({
          title: `${data?.title || 'Exito'}`,
          text: `${data?.message || 'Usuario registrado'}`,
          icon: `${data?.status || 'success'}`,
          buttons: [false],
          timer: 3000,
        });
      },
      error: (err) => {
        const message = err?.error?.message || 'No se pudo registrar el usuario';

        swal({
          title: 'Error',
          text: `${message}`,
          icon: 'error',
          buttons: [false],
          timer: 3000,
        });
      },
    });
  }

  /**
   * Comprueba el correo y la contraseña antes de llamar al API.
   *
   * El correo debe tener formato válido (la misma regla que aplica el backend).
   */
  private validCredentials(): boolean {
    const emailControl = this.userAdmin.get('email');
    const passwordControl = this.userAdmin.get('password');

    emailControl?.markAsTouched();
    passwordControl?.markAsTouched();

    const email = `${emailControl?.value ?? ''}`.trim();
    const password = `${passwordControl?.value ?? ''}`;

    if (!email || emailControl?.invalid) {
      swal({
        title: 'Correo inválido',
        text: 'Debes indicar un correo electrónico válido, por ejemplo admin@local.dev.',
        icon: 'warning',
        buttons: [false],
        timer: 4000,
      });
      return false;
    }

    if (!password) {
      swal({
        title: 'Contraseña requerida',
        text: 'Escribe tu contraseña para continuar.',
        icon: 'warning',
        buttons: [false],
        timer: 4000,
      });
      return false;
    }

    return true;
  }

  /**
   * Logout the user.
   *
   * This function removes the token from local storage, sets the isLogged variable to false,
   * and navigates to the home page.
   */
  logout() {
    // Remove the token from local storage
    localStorage.removeItem('tokenAdmin');

    // Set the isLogged variable to false
    this.isLogged = false;

    // Navigate to the home page
    this.router.navigate(['/home']);
  }
  // logout the user



}
