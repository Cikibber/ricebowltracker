import { Button } from '@astryxdesign/core/Button';
import { Grid } from '@astryxdesign/core/Grid';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ORDER_STATUS_LIST } from '../../../shared';
import { DateField } from '../components/DateField';
import type { OrderFilters as Filters } from '../lib/filters';

const ALL = 'all';
const option = (value: string, label = value) => ({ value, label });
const PAYMENT_OPTIONS = [option(ALL, 'Any payment'), option('Unpaid'), option('Paid')];
const STATUS_OPTIONS = [option(ALL, 'Any status'), ...ORDER_STATUS_LIST.map((s) => option(s))];
const SOURCE_OPTIONS = [option(ALL, 'Any source'), option('tracker', 'Tracker (RB)'), option('donburix', 'DonburiX (DX)')];

interface Props {
  filters: Filters;
  onChange: (key: keyof Filters & string, value: string) => void;
  onClear: () => void;
  isActive: boolean;
}

export function OrderFilters({ filters, onChange, onClear, isActive }: Props) {
  const select = (key: keyof Filters) => (v: string | null) => onChange(key, !v || v === ALL ? '' : v);
  return (
    <Grid columns={{ minWidth: 160 }} gap={3} align="end">
      <TextInput
        label="Search"
        type="search"
        placeholder="Name or Ref"
        value={filters.q}
        onChange={(v) => onChange('q', v)}
        startIcon="search"
        hasClear
      />
      <Selector label="Payment" options={PAYMENT_OPTIONS} value={filters.payment || ALL} onChange={select('payment')} />
      <Selector label="Status" options={STATUS_OPTIONS} value={filters.status || ALL} onChange={select('status')} />
      <Selector label="Source" options={SOURCE_OPTIONS} value={filters.source || ALL} onChange={select('source')} />
      <DateField label="From" value={filters.from} onChange={(v) => onChange('from', v)} />
      <DateField label="To" value={filters.to} onChange={(v) => onChange('to', v)} />
      {isActive && <Button label="Clear filters" variant="ghost" onClick={onClear} />}
    </Grid>
  );
}
