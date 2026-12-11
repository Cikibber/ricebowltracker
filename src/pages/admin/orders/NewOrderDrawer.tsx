import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { db } from '../../../firebase';
import { formatRupiah } from '../../../lib/format';
import { createTrackerOrder, type CreatedOrder } from '../../../lib/orders';
import type { MenuPriceInfo } from '../../../shared';
import { EMPTY_DRAFT, draftItems, previewTotal, toInput, withQty, type NewOrderDraft } from '../lib/newOrderDraft';
import { errorText } from '../lib/orderMeta';
import { NewOrderForm } from './NewOrderForm';
import { OrderCreated } from './OrderCreated';

interface Props {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  priceBook: Readonly<Record<string, MenuPriceInfo>>;
}

interface FooterProps {
  total: number | null;
  error: string;
  isSaving: boolean;
  onSave: () => void;
  onCancel: () => void;
}

function DraftFooter({ total, error, isSaving, onSave, onCancel }: FooterProps) {
  return (
    <>
      <Stack gap={1}>
        <Text color="secondary">Total</Text>
        <Text size="2xl" weight="bold" hasTabularNumbers aria-live="polite">
          {total === null ? 'Cannot price this order' : formatRupiah(total)}
        </Text>
      </Stack>
      {error && <Banner status="error" title={error} />}
      <Stack direction="horizontal" gap={2}>
        <Button label="Save order" variant="primary" isLoading={isSaving} onClick={onSave} />
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
      </Stack>
    </>
  );
}

function validate(draft: NewOrderDraft, total: number | null): string {
  if (!draft.customerName.trim()) return 'Enter the customer name.';
  if (draftItems(draft).length === 0) return 'Add at least one menu item.';
  if (total === null) return 'One of the items is no longer available.';
  if (total <= 0) return 'The total must be more than Rp 0.';
  return '';
}

export function NewOrderDrawer({ isOpen, onOpenChange, priceBook }: Props) {
  const [draft, setDraft] = useState<NewOrderDraft>(EMPTY_DRAFT);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [created, setCreated] = useState<CreatedOrder | null>(null);
  const preview = previewTotal(draft, priceBook);

  const reset = () => {
    setDraft(EMPTY_DRAFT);
    setCreated(null);
    setError('');
  };
  const close = () => {
    onOpenChange(false);
    reset();
  };

  async function save() {
    const problem = validate(draft, preview?.total ?? null);
    setError(problem);
    if (problem) return;
    setIsSaving(true);
    try {
      setCreated(await createTrackerOrder(db, toInput(draft), priceBook));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Drawer isOpen={isOpen} onOpenChange={(open) => {
        // Closing mid-save would clear the draft under the pending result: wait for it.
        if (open) onOpenChange(true);
        else if (!isSaving) close();
      }} label="New order" purpose="form" width={460} padding={4}>
      <Stack gap={4}>
        <Heading level={2}>New order</Heading>
        {created ? (
          <OrderCreated
            created={created}
            customerName={draft.customerName.trim()}
            customerPhone={draft.customerPhone}
            total={preview?.total ?? 0}
            onNext={reset}
            onClose={close}
          />
        ) : (
          <>
            <NewOrderForm
              draft={draft}
              priceBook={priceBook}
              nameError={error === 'Enter the customer name.' ? error : ''}
              onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              onStep={(id, delta) => setDraft((d) => withQty(d, id, delta))}
            />
            <DraftFooter total={preview?.total ?? null} error={error} isSaving={isSaving} onSave={save} onCancel={close} />
          </>
        )}
      </Stack>
    </Drawer>
  );
}
