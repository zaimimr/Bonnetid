import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { Button, Divider, IconButton, ListRow, Sheet, TextField } from '@/components/ui';
import { language, t } from '@/lib/i18n';
import { formatAmount, type ZakatForm, type ZakatSummary } from '@/lib/zakat';
import {
  formatSavedDate,
  localDate,
  MAX_NAME_LENGTH,
  restoreForm,
  savedName,
} from '@/lib/zakatSaved';
import { useZakatSavedStore } from '@/store/zakatSaved';
import { spacing } from '@/theme/tokens';

export function SavedSheet({
  visible,
  onClose,
  form,
  result,
  onOpen,
}: {
  visible: boolean;
  onClose: () => void;
  form: ZakatForm;
  result: ZakatSummary;
  onOpen: (form: ZakatForm) => void;
}) {
  const saved = useZakatSavedStore((store) => store.saved);
  const save = useZakatSavedStore((store) => store.save);
  const remove = useZakatSavedStore((store) => store.remove);
  const [name, setName] = useState('');
  const cleanName = savedName(name);

  const saveCurrent = () => {
    const now = new Date();
    save({
      id: String(now.getTime()),
      name: cleanName,
      date: localDate(now),
      status: result.status,
      zakat: result.zakat,
      wealth: result.wealth,
      nisab: result.nisab,
      form,
    });
    setName('');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('zakat.saved')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <TextField
            value={name}
            onChangeText={setName}
            maxLength={MAX_NAME_LENGTH}
            placeholder={t('zakat.saveName')}
            accessibilityLabel={t('zakat.saveName')}
            returnKeyType="done"
          />
        </View>
        <Button label={t('zakat.save')} onPress={saveCurrent} disabled={cleanName === ''} />
      </View>
      {saved.map((item) => (
        <Fragment key={item.id}>
          <Divider />
          <ListRow
            title={item.name}
            subtitle={t('zakat.savedLine', {
              date: formatSavedDate(item.date),
              amount: formatAmount(item.zakat, language()),
            })}
            onPress={() => {
              onOpen(restoreForm(item.form));
              onClose();
            }}
            trailing={
              <IconButton
                name="x"
                accessibilityLabel={t('zakat.delete', { name: item.name })}
                onPress={() => remove(item.id)}
              />
            }
          />
        </Fragment>
      ))}
    </Sheet>
  );
}
