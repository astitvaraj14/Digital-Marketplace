import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ allowedRoles = [], roles = [], children }) => {
  const { user } = useAuth();
  const requiredRoles = allowedRoles.length > 0 ? allowedRoles : roles;

  // Redirect to login if user is not authenticated
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check whether the user has the required role
  if (
    requiredRoles.length > 0 &&
    !requiredRoles.includes(user.role)
  ) {
    return <Navigate to="/" replace />;
  }

  // Render wrapped children if provided, otherwise nested route Outlet
  return children ? children : <Outlet />;
};

export default ProtectedRoute;