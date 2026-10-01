import { Badge } from '@mantine/core';
import { IconCheck, IconAlertCircle } from '@tabler/icons-react';

export default function PaymentBadge({ status, size = 'md', ...props }) {
  const isPaid = status === 'Paid';

  return (
    <Badge
      size={size}
      variant="light"
      color={isPaid ? 'teal' : 'red'}
      leftSection={
        isPaid
          ? <IconCheck size={14} />
          : <IconAlertCircle size={14} />
      }
      style={{
        animation: isPaid ? 'none' : 'pulse-danger 2s ease-in-out infinite',
        textTransform: 'capitalize',
        fontWeight: 600,
        letterSpacing: '0.02em',
      }}
      {...props}
    >
      {status}
    </Badge>
  );
}
