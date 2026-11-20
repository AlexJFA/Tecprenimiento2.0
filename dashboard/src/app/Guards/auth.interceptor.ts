import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { HttpErrorResponse, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const router = inject(Router);
  const token = localStorage.getItem('tokenAdmin');

  let clonedRequest = req;

  if (token) {
    clonedRequest = req.clone({
      setHeaders: {
        Authorization: token
      }
    });
  }

  return next(clonedRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      // En login/registro el 401 lo muestra el componente con el mensaje del
      // API; aquí solo se gestiona una sesión ya iniciada que caducó.
      const isAuthRequest =
        req.url.includes('/authentication') || req.url.includes('/register');

      if (error.status === 401 && !isAuthRequest) {
        localStorage.removeItem('tokenAdmin');
        alert('Sesión caducada. Por favor, inicie sesión nuevamente.');
        router.navigate(['/home']);
      }
      return throwError(() => error);
    })
  );
};
