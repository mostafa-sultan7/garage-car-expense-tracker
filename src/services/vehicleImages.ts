import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { createId } from '@/lib/id';

/**
 * Vehicle photos are copied into the app's persistent document directory.
 * The temporary URI returned by the picker is never stored.
 */
const dir = () => new Directory(Paths.document, 'vehicle-images');

export function imageUri(fileName: string | null): string | null {
  if (!fileName) return null;
  try {
    const f = new File(dir(), fileName);
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

export type PickResult = { ok: true; fileName: string } | { ok: false; reason: 'cancelled' | 'denied' | 'error'; message?: string };

export async function pickVehicleImage(source: 'library' | 'camera'): Promise<PickResult> {
  try {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { ok: false, reason: 'denied' };
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [16, 10], quality: 0.7 };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled || !res.assets[0]) return { ok: false, reason: 'cancelled' };
    const d = dir();
    if (!d.exists) d.create({ intermediates: true });
    const ext = (res.assets[0].uri.split('.').pop() ?? 'jpg').split('?')[0]!.slice(0, 5) || 'jpg';
    const fileName = `${createId()}.${ext}`;
    await new File(res.assets[0].uri).copy(new File(d, fileName));
    return { ok: true, fileName };
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export function deleteVehicleImage(fileName: string | null): void {
  if (!fileName) return;
  try {
    const f = new File(dir(), fileName);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}
