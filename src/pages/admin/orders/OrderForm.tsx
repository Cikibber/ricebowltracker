import { Grid } from '@astryxdesign/core/Grid';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Stack } from '@astryxdesign/core/Stack';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { LIMITS, ORDER_STATUS_LIST, SPICE_LEVELS, type MenuPriceInfo, type SpiceLevel } from '../../../shared';
import type { NewOrderDraft } from '../lib/newOrderDraft';
import { MenuLines } from './MenuLines';

const MAX_ADJUSTMENT = 5_000_000;
const OPEN_STATUSES = ORDER_STATUS_LIST.filter((s) => s !== 'Cancelled');

interface Props {
  draft: NewOrderDraft;
  priceBook: Readonly<Record<string, MenuPriceInfo>>;
  nameError: string;
  /** Editing leaves status and payment to their own actions. */
  isEdit: boolean;
  onChange: (patch: Partial<NewOrderDraft>) => void;
  onStep: (menuItemId: string, delta: number) => void;
}

export function OrderForm({ draft, priceBook, nameError, isEdit, onChange, onStep }: Props) {
  return (
    <Stack gap={4}>
      <TextInput
        label="Customer name"
        value={draft.customerName}
        onChange={(v) => onChange({ customerName: v })}
        isRequired
        autoCapitalize="words"
        status={nameError ? { type: 'error', message: nameError } : undefined}
      />
      <TextInput
        label="Phone"
        type="tel"
        inputMode="tel"
        description="For the WhatsApp link. 08… or +62…"
        value={draft.customerPhone}
        onChange={(v) => onChange({ customerPhone: v })}
        isOptional
      />
      <MenuLines priceBook={priceBook} qty={draft.qty} onStep={onStep} />
      <Grid columns={{ minWidth: 150 }} gap={3}>
        <NumberInput
          label="Adjustment (Rp)"
          description="Delivery fee, or minus for a discount"
          value={draft.adjustment}
          onChange={(v) => onChange({ adjustment: Number.isFinite(v) ? Math.trunc(v) : 0 })}
          min={-MAX_ADJUSTMENT}
          max={MAX_ADJUSTMENT}
          step={1000}
          isIntegerOnly
        />
        <TextInput
          label="Adjustment note"
          value={draft.adjustmentNote}
          onChange={(v) => onChange({ adjustmentNote: v.slice(0, 80) })}
          isOptional
        />
      </Grid>
      <Selector
        label="Spice"
        options={[...SPICE_LEVELS]}
        value={draft.spiceLevel}
        onChange={(v) => onChange({ spiceLevel: (v ?? 'Normal') as SpiceLevel })}
      />
      <TextArea
        label="Notes"
        value={draft.deliveryNotes}
        onChange={(v) => onChange({ deliveryNotes: v })}
        maxLength={LIMITS.MAX_NOTES}
        isOptional
      />
      {!isEdit && <SegmentedControl
        label="Payment"
        value={draft.paymentStatus}
        onChange={(v) => onChange({ paymentStatus: v === 'Paid' ? 'Paid' : 'Unpaid' })}
      >
        <SegmentedControlItem value="Unpaid" label="Unpaid" />
        <SegmentedControlItem value="Paid" label="Paid" />
      </SegmentedControl>}
      {!isEdit && <Selector
        label="Status"
        options={[...OPEN_STATUSES]}
        value={draft.orderStatus}
        onChange={(v) => onChange({ orderStatus: v ?? 'Pending' })}
      />}
    </Stack>
  );
}
