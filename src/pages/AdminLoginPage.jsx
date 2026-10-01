import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Title,
  Text,
  TextInput,
  PasswordInput,
  Button,
  Stack,
  Group,
  Box,
  Alert,
  Anchor,
} from '@mantine/core';
import { IconMail, IconLock, IconAlertCircle, IconBowlFilled } from '@tabler/icons-react';
import { useAuth } from '../hooks/useAuth';
import { Link } from 'react-router-dom';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  // If already logged in, redirect
  if (user) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      const messages = {
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/invalid-email': 'Invalid email address.',
        'auth/too-many-requests': 'Too many attempts. Try again later.',
        'auth/invalid-credential': 'Invalid email or password.',
      };
      setError(messages[err.code] || 'Login failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <Box
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #141414 0%, #1a1a2e 50%, #141414 100%)',
      }}
      className="hero-pattern"
    >
      <Container size={440} w="100%">
        <Stack align="center" mb="xl" className="animate-fade-in-up">
          <Box
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 32px rgba(255, 179, 0, 0.3)',
            }}
          >
            <IconBowlFilled size={30} color="#141414" />
          </Box>
          <div style={{ textAlign: 'center' }}>
            <Title
              order={2}
              fw={800}
              style={{
                background: 'linear-gradient(135deg, #FFE082, #FFB300)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Admin Login
            </Title>
            <Text size="sm" c="dimmed" mt={4}>
              Sign in to manage your rice bowl business
            </Text>
          </div>
        </Stack>

        <Paper
          p="xl"
          radius="lg"
          className="animate-fade-in-up stagger-2"
          style={{
            background: 'rgba(30, 30, 30, 0.8)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <form onSubmit={handleSubmit}>
            <Stack gap="md">
              {error && (
                <Alert
                  color="red"
                  variant="light"
                  icon={<IconAlertCircle size={18} />}
                  radius="md"
                >
                  {error}
                </Alert>
              )}

              <TextInput
                label="Email"
                placeholder="admin@ricebowl.com"
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
                leftSection={<IconMail size={18} />}
                size="md"
                required
                styles={{
                  label: { color: '#A3A3A3', fontWeight: 600, marginBottom: 6 },
                  input: {
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#F5F5F5',
                  },
                }}
              />

              <PasswordInput
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                leftSection={<IconLock size={18} />}
                size="md"
                required
                styles={{
                  label: { color: '#A3A3A3', fontWeight: 600, marginBottom: 6 },
                  input: {
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#F5F5F5',
                  },
                }}
              />

              <Button
                type="submit"
                fullWidth
                size="md"
                loading={loading}
                variant="gradient"
                gradient={{ from: '#FFB300', to: '#FF8F00', deg: 135 }}
                mt="sm"
                styles={{
                  root: {
                    height: 48,
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: '#141414',
                  },
                }}
              >
                Sign In
              </Button>
            </Stack>
          </form>
        </Paper>

        <Group justify="center" mt="lg" className="animate-fade-in-up stagger-3">
          <Anchor component={Link} to="/" size="sm" c="dimmed">
            ← Back to storefront
          </Anchor>
        </Group>
      </Container>
    </Box>
  );
}
