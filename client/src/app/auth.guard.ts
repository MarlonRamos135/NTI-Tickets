import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { UserRole } from './models';
import { SessionService } from './session.service';

export const authGuard: CanActivateFn = (route) => {
  const session = inject(SessionService);
  const router = inject(Router);
  return session.restore().pipe(
    map((authenticated) => {
      if (!authenticated) return router.createUrlTree(['/login']);
      const allowedRoles = route.data['roles'] as UserRole[] | undefined;
      const role = session.user()?.role;
      if (!allowedRoles || (role && allowedRoles.includes(role))) return true;
      const user = session.user();
      const previous = user ? sessionStorage.getItem(`lastRoute:${user.id}`) : null;
      const previousPath = previous?.split(/[?#]/)[0] ?? '';
      if (previous && /^\/(?:services|tickets(?:\/(?:new|[0-9]+))?)?$/.test(previousPath)) {
        return router.parseUrl(previous);
      }
      return router.createUrlTree(['/']);
    }),
  );
};

export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  return session.restore().pipe(
    map((authenticated) => authenticated ? router.createUrlTree(['/']) : true),
  );
};
