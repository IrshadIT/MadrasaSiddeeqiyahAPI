import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authService } from '../services/authService';

/**
 * Route guard that requires authentication. Unauthenticated users are
 * redirected to /login with the current location as return state.
 */
export const AuthRoute = ({ children }: { children: ReactNode }) => {
  const location = useLocation();

  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
};

/**
 * Route guard that requires a specific role. Users without the role are
 * redirected to /login.
 */
export const RoleRoute = ({ children, role }: { children: ReactNode; role: string }) => {
  if (!authService.isAuthenticated() || authService.getUserRole() !== role) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};
