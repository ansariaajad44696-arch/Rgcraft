import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type AuthProviderKind = 'google' | 'facebook';

export interface CloudVillageData {
  edits: Array<[string, number]>;
  openDoors: string[];
  posX: number;
  posY: number;
  posZ: number;
  yaw: number;
}

export interface CloudProfileData {
  ownerId: string;
  displayName: string;
  provider: AuthProviderKind;
}

const MAX_CLOUD_EDITS = 4000;
const MAX_OPEN_DOORS = 500;

export async function loadOrCreateUserProfile(
  uid: string,
  fallbackName: string,
  provider: AuthProviderKind,
): Promise<CloudProfileData> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanName = fallbackName.trim().slice(0, 24) || 'Builder';

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: uid,
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.trim().slice(0, 24)
            : cleanName,
        provider: data.provider === 'facebook' ? 'facebook' : 'google',
      };
    }

    await setDoc(ref, {
      ownerId: uid,
      displayName: cleanName,
      provider,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ownerId: uid, displayName: cleanName, provider };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserDisplayName(
  uid: string,
  displayName: string,
  provider: AuthProviderKind,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanName = displayName.trim().slice(0, 24) || 'Builder';
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        provider,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        displayName: cleanName,
        provider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCloudVillage(uid: string): Promise<CloudVillageData | null> {
  const path = `users/${uid}/world/village`;
  const ref = doc(db, 'users', uid, 'world', 'village');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawEdits = data.edits && typeof data.edits === 'object' ? (data.edits as Record<string, unknown>) : {};
    const edits: Array<[string, number]> = [];
    for (const [k, v] of Object.entries(rawEdits)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 250) {
        edits.push([k, v]);
      }
    }
    const openDoors: string[] = Array.isArray(data.openDoors)
      ? data.openDoors.filter((k): k is string => typeof k === 'string').slice(0, MAX_OPEN_DOORS)
      : [];
    return {
      edits,
      openDoors,
      posX: typeof data.posX === 'number' && Number.isFinite(data.posX) ? data.posX : 0.5,
      posY: typeof data.posY === 'number' && Number.isFinite(data.posY) ? data.posY : 11,
      posZ: typeof data.posZ === 'number' && Number.isFinite(data.posZ) ? data.posZ : 3.5,
      yaw: typeof data.yaw === 'number' && Number.isFinite(data.yaw) ? data.yaw : 0.05,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudVillage(
  uid: string,
  village: CloudVillageData,
): Promise<void> {
  const path = `users/${uid}/world/village`;
  const ref = doc(db, 'users', uid, 'world', 'village');
  const editsMap: Record<string, number> = {};
  const limitCount = Math.min(village.edits.length, MAX_CLOUD_EDITS);
  for (let i = 0; i < limitCount; i++) {
    const [k, id] = village.edits[i];
    if (typeof k === 'string' && typeof id === 'number' && Number.isFinite(id)) {
      editsMap[k] = id;
    }
  }
  const openDoors = village.openDoors
    .filter((k) => typeof k === 'string' && k.length <= 40)
    .slice(0, MAX_OPEN_DOORS);

  const payload = {
    edits: editsMap,
    openDoors,
    posX: Math.max(-100000, Math.min(100000, Number(village.posX.toFixed(2)))),
    posY: Math.max(-20, Math.min(200, Number(village.posY.toFixed(2)))),
    posZ: Math.max(-100000, Math.min(100000, Number(village.posZ.toFixed(2)))),
    yaw: Math.max(-100, Math.min(100, Number(village.yaw.toFixed(3)))),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
