import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { MenuItemDraft } from '../../../hooks/useMenu';
import { errorText } from '../lib/orderMeta';
import { validateMenuForm, type MenuFormErrors, type MenuFormValues } from '../lib/menuForm';

interface Props {
  title: string;
  initial: MenuFormValues;
  onSave: (draft: MenuItemDraft) => Promise<void>;
  onClose: () => void;
}

const err = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

/** Mounted only while open, so each edit starts from the item's saved values. */
export function MenuItemDrawer({ title, initial, onSave, onClose }: Props) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<MenuFormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const set = (patch: Partial<MenuFormValues>) => setValues((v) => ({ ...v, ...patch }));

  async function save() {
    const result = validateMenuForm(values);
    setErrors(result.errors);
    if (!result.draft) return;
    setIsSaving(true);
    setSaveError('');
    try {
      await onSave(result.draft);
      onClose();
    } catch (e) {
      setSaveError(errorText(e));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Drawer isOpen onOpenChange={(open) => !open && onClose()} label={title} purpose="form" width={440} padding={4}>
      <Stack gap={4}>
        <Heading level={2}>{title}</Heading>
        <TextInput label="Name" value={values.name} onChange={(name) => set({ name })} isRequired status={err(errors.name)} />
        <TextArea label="Description" value={values.description} onChange={(description) => set({ description })} isOptional />
        <Grid columns={{ minWidth: 140 }} gap={3}>
          <TextInput label="Price (Rp)" inputMode="numeric" value={values.price} onChange={(price) => set({ price })} isRequired status={err(errors.price)} />
          <TextInput label="Sort order" inputMode="numeric" value={values.sortOrder} onChange={(sortOrder) => set({ sortOrder })} status={err(errors.sortOrder)} />
        </Grid>
        <TextInput label="Category" value={values.category} onChange={(category) => set({ category })} isOptional />
        <TextInput label="Image path" value={values.imagePath} onChange={(imagePath) => set({ imagePath })} isOptional status={err(errors.imagePath)} />
        <Switch label="Available" value={values.isAvailable} onChange={(isAvailable) => set({ isAvailable })} />
        {saveError && <Banner status="error" title={saveError} />}
        <Stack direction="horizontal" gap={2}>
          <Button label="Save item" variant="primary" isLoading={isSaving} onClick={save} />
          <Button label="Cancel" variant="ghost" onClick={onClose} />
        </Stack>
      </Stack>
    </Drawer>
  );
}
