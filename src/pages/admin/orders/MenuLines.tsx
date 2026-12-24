import { Button } from '@astryxdesign/core/Button';
import { List, ListItem } from '@astryxdesign/core/List';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { formatRupiah } from '../../../lib/format';
import type { MenuPriceInfo } from '../../../shared';

interface Props {
  priceBook: Readonly<Record<string, MenuPriceInfo>>;
  qty: Readonly<Record<string, number>>;
  onStep: (menuItemId: string, delta: number) => void;
}

/** Menu lines with large steppers: tapped one-handed on a phone while chatting on WhatsApp. */
export function MenuLines({ priceBook, qty, onStep }: Props) {
  // An item that sells out while the order is being typed stays visible, so it can be taken off.
  const available = Object.entries(priceBook).filter(([id, m]) => m.isAvailable || (qty[id] ?? 0) > 0);
  if (available.length === 0) return <Text color="secondary">No menu items are available. Add or enable one on the Menu page.</Text>;
  return (
    <List hasDividers density="compact" edge="flush" header={<Text weight="semibold">Menu</Text>}>
      {available.map(([id, m]) => {
        const n = qty[id] ?? 0;
        return (
          <ListItem
            key={id}
            label={m.name}
            description={m.isAvailable ? formatRupiah(m.price) : 'Sold out: remove it to save'}
            endContent={
              <Stack direction="horizontal" gap={2} vAlign="center">
                <Button label={`Remove one ${m.name}`} isDisabled={n === 0} onClick={() => onStep(id, -1)}>−</Button>
                <Text weight="bold" hasTabularNumbers aria-live="polite">{String(n)}</Text>
                <Button label={`Add one ${m.name}`} isDisabled={!m.isAvailable} onClick={() => onStep(id, 1)}>+</Button>
              </Stack>
            }
          />
        );
      })}
    </List>
  );
}
