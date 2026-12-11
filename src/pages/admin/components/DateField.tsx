import { DateInput } from '@astryxdesign/core/DateInput';

type ISODate = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

interface Props {
  label: string;
  /** YYYY-MM-DD or '' */
  value: string;
  onChange: (value: string) => void;
}

/** DateInput with plain string in and out ('' means unset). */
export function DateField({ label, value, onChange }: Props) {
  return (
    <DateInput
      label={label}
      value={value ? (value as ISODate) : undefined}
      onChange={(v) => onChange(v ?? '')}
      format="date"
      weekStartsOn="mon"
      hasClear
      size="md"
    />
  );
}
