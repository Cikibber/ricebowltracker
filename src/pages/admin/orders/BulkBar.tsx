import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { formatRupiah } from '../../../lib/format';
import { isCollectible } from '../../../lib/orderRules';
import type { Order } from '../../../lib/orders';
import { countsAsRevenue } from '../../../shared';

interface Props {
  orders: Order[];
  onMarkPaid: (targets: Order[]) => Promise<void>;
  onExport: () => void;
}

export function BulkBar({ orders, onMarkPaid, onExport }: Props) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const unpaid = orders.filter(isCollectible);
  const billed = orders.filter(countsAsRevenue).reduce((s, o) => s + o.totalAmount, 0);
  const owed = unpaid.reduce((s, o) => s + o.totalAmount, 0);

  async function confirm() {
    setIsWorking(true);
    try {
      await onMarkPaid(unpaid);
      setIsConfirming(false);
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
      <Text color="secondary" hasTabularNumbers>
        {`${orders.length} orders shown, ${formatRupiah(billed)} billed`}
      </Text>
      <Stack direction="horizontal" gap={2} wrap="wrap">
        {unpaid.length > 0 && <Button label={`Mark ${unpaid.length} as paid`} onClick={() => setIsConfirming(true)} />}
        <Button label="Export CSV" isDisabled={orders.length === 0} onClick={onExport} />
      </Stack>
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Mark ${unpaid.length} orders as paid?`}
        description={`Every unpaid order in the current filter, ${formatRupiah(owed)} in total, will be marked paid.`}
        actionLabel="Mark paid"
        actionVariant="primary"
        isActionLoading={isWorking}
        onAction={confirm}
      />
    </Stack>
  );
}
