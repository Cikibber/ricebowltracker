import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { saveStoreSettings, useStoreSettings, type StoreSettings } from '../../hooks/useStoreSettings';
import { normalizePhone } from '../../shared';
import { errorText } from './lib/orderMeta';

const MAX_ANNOUNCEMENT = 280;
const MAX_HOURS = 80;

type Form = Pick<StoreSettings, 'waNumber' | 'openHours' | 'announcement'>;

function changedFields(before: Form, after: Form): Partial<Form> {
  return Object.fromEntries(Object.entries(after).filter(([k, v]) => before[k as keyof Form] !== v));
}

function SettingsForm({ initial }: { initial: Form }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [phoneError, setPhoneError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const showToast = useToast();
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  async function save() {
    const waNumber = form.waNumber.trim() ? normalizePhone(form.waNumber) : '';
    if (form.waNumber.trim() && !waNumber) {
      setPhoneError('Enter a valid Indonesian number, for example 0812 3456 7890.');
      return;
    }
    setPhoneError('');
    setIsSaving(true);
    try {
      const next: Form = { waNumber, openHours: form.openHours.trim(), announcement: form.announcement.trim() };
      // Send only the fields edited here, so an old tab cannot undo a change made on another phone.
      await saveStoreSettings(changedFields(saved, next));
      setSaved(next);
      setForm(next);
      showToast({ body: 'Settings saved' });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Stack gap={4} maxWidth="36rem">
      <TextInput label="WhatsApp number" type="tel" inputMode="tel" value={form.waNumber} onChange={(waNumber) => set({ waNumber })}
        description="Customers order on this number. Saved as 62…" status={phoneError ? { type: 'error', message: phoneError } : undefined} />
      <TextInput label="Opening hours" value={form.openHours} onChange={(v) => set({ openHours: v.slice(0, MAX_HOURS) })}
        placeholder="Mon to Sat, 10.00 to 20.00" isOptional />
      <TextArea label="Announcement" value={form.announcement} onChange={(announcement) => set({ announcement })}
        maxLength={MAX_ANNOUNCEMENT} description="Shown on the storefront. Leave empty to hide." isOptional />
      <Button label="Save settings" variant="primary" isLoading={isSaving} onClick={save} />
    </Stack>
  );
}

export default function SettingsPage() {
  const { settings, loading, error } = useStoreSettings();
  const showToast = useToast();

  async function toggleOpen(isOpen: boolean) {
    try {
      await saveStoreSettings({ isOpen });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    }
  }

  return (
    <>
      <Heading level={1}>Settings</Heading>
      <Banner
        status="warning"
        title="Public: anyone can read these settings"
        description="The storefront and the DonburiX app show them. Never put passwords, bank PINs or private notes here."
        collapsible={false}
      />
      {loading ? (
        <Skeleton height="16rem" radius="none" />
      ) : error ? (
        // Editing a form filled with fallbacks would overwrite the real values: block it.
        <Banner status="error" title="Could not load settings" description={errorText(error)} collapsible={false} />
      ) : (
        <>
          <Switch label={settings.isOpen ? 'Store open' : 'Store closed'} description="Closed stops new storefront orders."
            value={settings.isOpen} changeAction={toggleOpen} />
          <SettingsForm initial={{ waNumber: settings.waNumber, openHours: settings.openHours, announcement: settings.announcement }} />
        </>
      )}
    </>
  );
}
