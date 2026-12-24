import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AuthForm from '../components/AuthForm';

const FIELDS = [
  { name: 'username', label: 'Username', type: 'text', autoComplete: 'username', hint: 'Shown on snippets you share' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
];

export default function Register() {
  const { user, register } = useAuth();
  const location = useLocation();
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  return (
    <AuthForm
      key="register"
      title="Create your account"
      fields={FIELDS}
      submitLabel="Create account"
      onSubmit={register}
      footer={<>Already have one? <Link to="/login" state={location.state} className="font-medium text-ink underline">Sign in</Link></>}
    />
  );
}
