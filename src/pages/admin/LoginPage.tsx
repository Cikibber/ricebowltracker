import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useAuth } from '../../hooks/useAuth';

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
};

function loginError(err: unknown): string {
  const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
  return AUTH_MESSAGES[code] ?? 'Sign-in failed. Try again.';
}

export default function LoginPage() {
  const { user, isAdmin, loading, login, logout } = useAuth();
  const navigate = useNavigate();
  // Set by the route guard via router state, so a crafted link cannot sign anyone out.
  const isDenied = (useLocation().state as { denied?: boolean } | null)?.denied === true;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A signed-in non-admin is sent here by the route guard: sign them out so they can switch accounts.
  useEffect(() => {
    if (isDenied && user) logout().catch(() => setError('Could not sign out. Reload the page.'));
  }, [isDenied, user, logout]);

  if (!loading && user && isAdmin && !isDenied) return <Navigate to="/admin" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(loginError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Stack as="main" hAlign="center" paddingInline={4} paddingBlock={10}>
      <Stack gap={6} width="100%" maxWidth="24rem">
        <Stack gap={2}>
          <Heading level={1}>RiceBowl Kitchen</Heading>
          <Text color="secondary">Owner sign-in</Text>
        </Stack>
        {isDenied && (
          <Banner status="warning" title="This account is not an admin" description="Sign in with the owner account." />
        )}
        {error && <Banner status="error" title={error} />}
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap={4}>
            <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" isRequired />
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              isRequired
            />
            <Button label="Sign in" type="submit" variant="primary" isLoading={isSubmitting} isDisabled={!email || !password} />
          </Stack>
        </form>
      </Stack>
    </Stack>
  );
}
