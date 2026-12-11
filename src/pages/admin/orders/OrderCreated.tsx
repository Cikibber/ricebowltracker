import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { formatRupiah } from '../../../lib/format';
import { statusLink } from '../../../lib/lookup';
import { waLink } from '../../../lib/whatsapp';
import type { CreatedOrder } from '../../../lib/orders';
import { normalizePhone } from '../../../shared';
import { copyText } from '../lib/download';
import { errorText } from '../lib/orderMeta';

interface Props {
  created: CreatedOrder;
  customerName: string;
  customerPhone: string;
  total: number;
  onNext: () => void;
  onClose: () => void;
}

export function OrderCreated({ created, customerName, customerPhone, total, onNext, onClose }: Props) {
  const showToast = useToast();
  const url = statusLink(window.location.origin, created.orderId, created.lookupCode);
  const phone = normalizePhone(customerPhone);
  const message = `Halo ${customerName}, pesanan ${created.orderId} (${formatRupiah(total)}) sudah kami catat.\nCek status: ${url}`;

  function copy() {
    copyText(url)
      .then(() => showToast({ body: 'Status link copied' }))
      .catch((err: unknown) => showToast({ body: errorText(err), type: 'error' }));
  }

  const waHref = phone ? waLink(phone, message) : null;

  return (
    <Stack gap={4}>
      <Banner status="success" title="Order saved" />
      <MetadataList>
        <MetadataListItem label="Ref"><Text weight="bold">{created.orderId}</Text></MetadataListItem>
        <MetadataListItem label="Code"><Text weight="bold" type="code">{created.lookupCode}</Text></MetadataListItem>
      </MetadataList>
      <Text color="secondary">The customer needs both to check the order. The link below carries them.</Text>
      <Stack direction="horizontal" gap={2} wrap="wrap">
        <Button label="Copy status link" onClick={copy} />
        {waHref && (
          <Button label="Send on WhatsApp" variant="primary" href={waHref} target="_blank" rel="noopener noreferrer" />
        )}
      </Stack>
      <Stack direction="horizontal" gap={2} wrap="wrap">
        <Button label="New order" onClick={onNext} />
        <Button label="Close" variant="ghost" onClick={onClose} />
      </Stack>
    </Stack>
  );
}
