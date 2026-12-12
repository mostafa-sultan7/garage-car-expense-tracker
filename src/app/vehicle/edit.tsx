import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { VehiclePhoto } from '@/components/VehiclePhoto';
import { Button, LoadingView, Row, Screen, TextField } from '@/components/ui';
import { deleteVehicle, getVehicle, listMaintenance, saveVehicle } from '@/db/repositories';
import { confirmDestructive, notify } from '@/lib/confirm';
import { parseInteger } from '@/lib/validation';
import { cancelNotification } from '@/services/notifications';
import { deleteVehicleImage, pickVehicleImage } from '@/services/vehicleImages';

export default function EditVehicle() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState(!id);
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [engine, setEngine] = useState('');
  const [plate, setPlate] = useState('');
  const [odo, setOdo] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [minOdo, setMinOdo] = useState(0);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getVehicle(db, id).then(async (v) => {
      if (v) {
        setMake(v.make);
        setModel(v.model);
        setYear(String(v.year));
        setEngine(v.engineSize);
        setPlate(v.licensePlate);
        setOdo(String(v.currentOdometer));
        setImage(v.imageFile);
        setOriginalImage(v.imageFile);
        const r = await db.getFirstAsync<{ m: number | null }>(
          'SELECT MAX(o) AS m FROM (SELECT MAX(odometer) AS o FROM fuel_logs WHERE vehicle_id = ? UNION ALL SELECT MAX(odometer) FROM car_expenses WHERE vehicle_id = ?)',
          id, id,
        );
        setMinOdo(r?.m ?? 0);
      }
      setLoaded(true);
    });
  }, [db, id]);

  const choose = async (source: 'library' | 'camera') => {
    const r = await pickVehicleImage(source);
    if (r.ok) {
      if (image && image !== originalImage) deleteVehicleImage(image);
      setImage(r.fileName);
    } else if (r.reason === 'denied') notify('Camera access needed', 'Allow camera access in system settings, or choose a photo from your library instead.');
    else if (r.reason === 'error') notify('Could not add photo', r.message);
  };

  const onSave = async () => {
    const e: Record<string, string | undefined> = {};
    if (!make.trim()) e.make = 'Enter the make.';
    if (!model.trim()) e.model = 'Enter the model.';
    const y = parseInteger(year);
    const thisYear = new Date().getFullYear();
    if (y === null || y < 1900 || y > thisYear + 1) e.year = `Enter a year between 1900 and ${thisYear + 1}.`;
    const o = odo.trim() ? parseInteger(odo) : 0;
    if (o === null || o < 0) e.odo = 'Enter a whole number of kilometres.';
    else if (o < minOdo) e.odo = `Can’t be lower than your latest logged reading (${minOdo.toLocaleString('en-US')} km).`;
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setSaving(true);
    try {
      const vid = await saveVehicle(db, { id, make, model, year: y!, engineSize: engine, licensePlate: plate, currentOdometer: o!, imageFile: image });
      if (originalImage && originalImage !== image) deleteVehicleImage(originalImage);
      if (id) router.back();
      else router.replace({ pathname: '/vehicle/[id]', params: { id: vid } });
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit vehicle' : 'Add vehicle' }} />
      <Screen bottomInset footer={<Button title={id ? 'Save' : 'Add vehicle'} size="lg" onPress={onSave} loading={saving} />}>
        <VehiclePhoto fileName={image} height={170} />
        <Row>
          <Button title="Choose photo" variant="secondary" icon="images-outline" size="sm" style={{ flex: 1 }} onPress={() => choose('library')} />
          <Button title="Take photo" variant="secondary" icon="camera-outline" size="sm" style={{ flex: 1 }} onPress={() => choose('camera')} />
          {image ? <Button title="Remove" variant="ghost" size="sm" onPress={() => setImage(null)} /> : null}
        </Row>
        <Row>
          <TextField containerStyle={{ flex: 1 }} label="Make" value={make} onChangeText={setMake} placeholder="e.g. Toyota" error={errors.make} maxLength={30} />
          <TextField containerStyle={{ flex: 1 }} label="Model" value={model} onChangeText={setModel} placeholder="e.g. Corolla" error={errors.model} maxLength={30} />
        </Row>
        <Row>
          <TextField containerStyle={{ flex: 1 }} label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="2020" error={errors.year} maxLength={4} />
          <TextField containerStyle={{ flex: 1 }} label="Engine size" value={engine} onChangeText={setEngine} placeholder="e.g. 1.6L" maxLength={12} />
        </Row>
        <TextField label="License plate" value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder="Optional" maxLength={15} />
        <TextField label="Current odometer" value={odo} onChangeText={setOdo} keyboardType="number-pad" suffix="km" placeholder="0" error={errors.odo} helper="Updates automatically when you log fuel or expenses with a higher reading." />
        {id ? (
          <View style={{ marginTop: 8 }}>
            <Button
              title="Delete vehicle"
              variant="danger"
              icon="trash-outline"
              onPress={async () => {
                if (!(await confirmDestructive('Delete vehicle?', 'All fuel logs, expenses, maintenance items and history for this vehicle will be removed.'))) return;
                for (const m of await listMaintenance(db, id)) for (const n of m.notificationIds) await cancelNotification(n);
                deleteVehicleImage(originalImage);
                await deleteVehicle(db, id);
                router.dismissAll();
              }}
            />
          </View>
        ) : null}
      </Screen>
    </>
  );
}
