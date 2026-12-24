import { useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, pixel, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { addMenuItem, updateMenuItem, useMenu, type MenuItem, type MenuItemDraft } from '../../hooks/useMenu';
import { formatRupiah } from '../../lib/format';
import { DataRegion } from './components/DataRegion';
import { PHONE_QUERY } from './components/phoneQuery';
import { EMPTY_MENU_FORM, toFormValues } from './lib/menuForm';
import { errorText } from './lib/orderMeta';
import { MenuItemDrawer } from './menu/MenuItemDrawer';

type Row = { id: string; item: MenuItem };
type Editing = { mode: 'add' } | { mode: 'edit'; item: MenuItem } | null;

export default function MenuPage() {
  const { items, loading, error } = useMenu();
  const showToast = useToast();
  const [editing, setEditing] = useState<Editing>(null);

  async function toggleAvailable(item: MenuItem, isAvailable: boolean) {
    try {
      await updateMenuItem(item.id, { isAvailable });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    }
  }

  async function save(draft: MenuItemDraft) {
    if (editing?.mode === 'edit') await updateMenuItem(editing.item.id, draft);
    else await addMenuItem(draft);
    showToast({ body: `${draft.name} saved` });
  }

  return (
    <MenuView items={items} loading={loading} error={error} onToggle={toggleAvailable}
      onEdit={(item) => setEditing({ mode: 'edit', item })} onAdd={() => setEditing({ mode: 'add' })}>
      {editing && (
        <MenuItemDrawer
          title={editing.mode === 'edit' ? `Edit ${editing.item.name}` : 'Add item'}
          initial={editing.mode === 'edit' ? toFormValues(editing.item) : EMPTY_MENU_FORM}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </MenuView>
  );
}

function menuColumns(onToggle: (item: MenuItem, v: boolean) => Promise<void>, onEdit: (item: MenuItem) => void): TableColumn<Row>[] {
  return [
    { key: 'name', header: 'Item', renderCell: ({ item }) => (
      <Stack gap={0}>
        <Text weight="semibold">{item.name}</Text>
        {item.category && <Text type="supporting" color="secondary">{item.category}</Text>}
      </Stack>
    ) },
    { key: 'price', header: 'Price', align: 'end', width: pixel(110), renderCell: ({ item }) => <Text hasTabularNumbers>{formatRupiah(item.price)}</Text> },
    { key: 'available', header: 'Available', width: pixel(110), renderCell: ({ item }) => (
      <Switch label={`${item.name} available`} isLabelHidden value={item.isAvailable} changeAction={(v) => onToggle(item, v)} />
    ) },
    { key: 'edit', header: 'Edit', width: pixel(90), resizable: false, renderCell: ({ item }) => (
      <Button label="Edit" size="sm" tooltip={`Edit ${item.name}`} onClick={() => onEdit(item)} />
    ) },
  ];
}

/** Four columns do not fit a phone: the name would be crushed to a few letters. */
function MenuPhoneList({ items, onToggle, onEdit }: Pick<ViewProps, 'items' | 'onToggle' | 'onEdit'>) {
  return (
    <List hasDividers edge="flush">
      {items.map((item) => (
        <ListItem
          key={item.id}
          label={item.name}
          description={`${formatRupiah(item.price)}${item.isAvailable ? '' : ', sold out'}`}
          endContent={
            <Stack direction="horizontal" gap={3} vAlign="center">
              <Switch label={`${item.name} available`} isLabelHidden value={item.isAvailable} changeAction={(v) => onToggle(item, v)} />
              <Button label="Edit" size="sm" tooltip={`Edit ${item.name}`} onClick={() => onEdit(item)} />
            </Stack>
          }
        />
      ))}
    </List>
  );
}

interface ViewProps {
  items: MenuItem[];
  loading: boolean;
  error: Error | null;
  onToggle: (item: MenuItem, v: boolean) => Promise<void>;
  onEdit: (item: MenuItem) => void;
  onAdd: () => void;
  children: ReactNode;
}

function MenuView({ items, loading, error, onToggle, onEdit, onAdd, children }: ViewProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  return (
    <>
      <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Menu</Heading>
        <Button label="Add item" variant="primary" onClick={onAdd} />
      </Stack>
      <DataRegion isLoading={loading} error={error} isEmpty={items.length === 0} emptyTitle="No menu items yet"
        emptyDescription="Add the first rice bowl so orders can be priced."
        emptyAction={<Button label="Add item" onClick={onAdd} />}>
        {isPhone ? (
          <MenuPhoneList items={items} onToggle={onToggle} onEdit={onEdit} />
        ) : (
          <Table<Row> data={items.map((item) => ({ id: item.id, item }))} columns={menuColumns(onToggle, onEdit)} idKey="id" density="compact" />
        )}
      </DataRegion>
      {children}
    </>
  );
}
