import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { db } from '../../../firebase';
import { useAuth } from '../../../hooks/useAuth';
import { useMenu } from '../../../hooks/useMenu';
import { useOrders } from '../../../hooks/useOrders';
import { formatRupiah } from '../../../lib/format';
import { editPriceBook } from '../../../lib/orderRules';
import { createTrackerOrder, updateTrackerOrder, type CreatedOrder, type Order } from '../../../lib/orders';
import {
  EMPTY_DRAFT, draftFromOrder, draftItems, previewTotal, repeatDraft, toInput, withQty, type NewOrderDraft,
} from '../lib/newOrderDraft';
import { errorText } from '../lib/orderMeta';
import { OrderCreated } from './OrderCreated';
import { OrderForm } from './OrderForm';

/** What the drawer is open for: a blank order, a copy of an old one, or a correction. */
export type DrawerTask = { kind: 'new' } | { kind: 'repeat' | 'edit'; order: Order };

interface FooterProps {
  total: number | null;
  error: string;
  isSaving: boolean;
  saveLabel: string;
  onSave: () => void;
  onCancel: () => void;
}

function DraftFooter({ total, error, isSaving, saveLabel, onSave, onCancel }: FooterProps) {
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
        <Button label={saveLabel} variant="primary" isLoading={isSaving} onClick={onSave} />
        <Button label="Cancel" variant="ghost" isDisabled={isSaving} onClick={onCancel} />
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

function initialDraft(task: DrawerTask): NewOrderDraft {
  if (task.kind === 'new') return EMPTY_DRAFT;
  return task.kind === 'edit' ? draftFromOrder(task.order) : repeatDraft(task.order);
}

const isSame = (a: NewOrderDraft, b: NewOrderDraft) => JSON.stringify(toInput(a)) === JSON.stringify(toInput(b));

/** Mounted only while open, so every task starts from its own draft. */
export function OrderDrawer({ task, onClose }: { task: DrawerTask; onClose: () => void }) {
  const { priceBook: menu } = useMenu();
  const { user } = useAuth();
  const { patchHistory } = useOrders();
  const showToast = useToast();
  const [start, setStart] = useState(() => initialDraft(task));
  const [draft, setDraft] = useState(start);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [created, setCreated] = useState<(CreatedOrder & { total: number }) | null>(null);

  const isEdit = task.kind === 'edit';
  const priceBook = isEdit ? editPriceBook(task.order, menu) : menu;
  const total = previewTotal(draft, priceBook)?.total ?? null;
  const title = isEdit ? `Edit ${task.order.orderId}` : 'New order';

  function requestClose() {
    if (isSaving) return; // the result is still coming
    if (!created && !isSame(draft, start)) setIsDiscarding(true);
    else onClose();
  }

  function startNext() {
    setStart(EMPTY_DRAFT);
    setDraft(EMPTY_DRAFT);
    setCreated(null);
  }

  async function save() {
    const problem = validate(draft, total);
    setError(problem);
    if (problem) return;
    setIsSaving(true);
    try {
      if (isEdit) {
        const saved = await updateTrackerOrder(db, task.order, toInput(draft), menu, user?.uid ?? '');
        patchHistory([task.order.id], saved);
        showToast({ body: `${task.order.orderId} saved` });
        onClose();
        return;
      }
      setCreated({ ...(await createTrackerOrder(db, toInput(draft), menu)), total: total ?? 0 });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Drawer isOpen onOpenChange={(open) => !open && requestClose()} label={title} purpose="form" width={460} padding={4}>
        <Stack gap={4}>
          <Heading level={2}>{title}</Heading>
          {created ? (
            <OrderCreated
              created={created}
              customerName={draft.customerName.trim()}
              customerPhone={draft.customerPhone}
              total={created.total}
              onNext={startNext}
              onClose={onClose}
            />
          ) : (
            <>
              <OrderForm
                draft={draft}
                priceBook={priceBook}
                isEdit={isEdit}
                nameError={error === 'Enter the customer name.' ? error : ''}
                onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
                onStep={(id, delta) => setDraft((d) => withQty(d, id, delta))}
              />
              <DraftFooter
                total={total}
                error={error}
                isSaving={isSaving}
                saveLabel={isEdit ? 'Save changes' : 'Save order'}
                onSave={save}
                onCancel={requestClose}
              />
            </>
          )}
        </Stack>
      </Drawer>
      <AlertDialog
        isOpen={isDiscarding}
        onOpenChange={setIsDiscarding}
        title="Discard what you typed?"
        description="This order has not been saved."
        actionLabel="Discard"
        cancelLabel="Keep editing"
        onAction={onClose}
      />
    </>
  );
}
