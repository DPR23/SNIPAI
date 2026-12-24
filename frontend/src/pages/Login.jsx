import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AuthForm from '../components/AuthForm';

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  // Signing in sets the user, which renders this redirect.
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  return (
    <AuthForm
      key="login"
      title="Sign in"
      fields={FIELDS}
      submitLabel="Sign in"
      onSubmit={login}
      footer={<>New here? <Link to="/register" state={location.state} className="font-medium text-ink underline">Create an account</Link></>}
    />
  );
}
