import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  Check,
  Columns2,
  Copy,
  DoorOpen,
  Hammer,
  LayoutGrid,
  Map as MapIcon,
  Moon,
  Pickaxe,
  Settings,
  Sun,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AnimalKind,
  BLOCK_DEFS,
  BlockId,
  DEFAULT_HOTBAR_BLOCKS,
} from './game/blocks';
import {
  DEFAULT_SETTINGS,
  EngineSnapshot,
  GameSettings,
  MapSnapshot,
  VoxelGameEngine,
} from './game/engine';
import {
  cloneHudLayout,
  DEFAULT_HUD_LAYOUT,
  HUD_CONTROL_IDS,
  HudControlId,
  HudLayout,
  loadHudLayout,
  saveHudLayout,
} from './game/hudLayout';
import {
  clientDeltaToStage,
  clientToStagePoint,
  isAutoRotatedPortrait,
  requestLandscapeFullscreen,
} from './game/viewport';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, facebookProvider, googleProvider } from './firebase';
import {
  AuthProviderKind,
  loadCloudVillage,
  loadOrCreateUserProfile,
  saveCloudVillage,
  saveUserDisplayName,
} from './game/cloudSave';
import { HudEditorBar } from './components/HudEditorBar';
import { InventoryModal } from './components/InventoryModal';
import { AuthAccountSummary, LoginScreen } from './components/LoginScreen';
import { MapModal } from './components/MapModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { RoomHubModal } from './components/RoomHubModal';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { TouchJoystick } from './components/TouchJoystick';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

const AUTH_CACHE_KEY = 'rgcraft_saved_login_v1';

function loadSavedAuth(): AuthAccountSummary | null {
  try {
    const raw = localStorage.getItem(AUTH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthAccountSummary>;
    if (
      typeof parsed?.uid === 'string' &&
      parsed.uid.trim() &&
      typeof parsed?.displayName === 'string'
    ) {
      return {
        uid: parsed.uid.trim(),
        displayName: parsed.displayName.trim().slice(0, 18) || 'Builder',
        provider: parsed.provider === 'facebook' ? 'facebook' : 'google',
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function saveSavedAuth(acct: AuthAccountSummary) {
  try {
    localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(acct));
    localStorage.setItem('blockfield_player_name_v1', acct.displayName);
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedAuth() {
  try {
    localStorage.removeItem(AUTH_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelGameEngine | null>(null);

  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookStartRef = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: 0 });
  const breakPointerIdRef = useRef<number | null>(null);
  const breakLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragHudRef = useRef<{
    id: HudControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [stageRotated, setStageRotated] = useState<boolean>(() => isAutoRotatedPortrait());
  const [screen, setScreen] = useState<'splash' | 'login' | 'rooms' | 'playing'>('splash');
  const [authAccount, setAuthAccount] = useState<AuthAccountSummary | null>(() => loadSavedAuth());
  const [playerName, setPlayerName] = useState<string>(() => {
    const savedAuth = loadSavedAuth();
    if (savedAuth?.displayName) return savedAuth.displayName;
    try {
      return localStorage.getItem('blockfield_player_name_v1') || 'Builder';
    } catch {
      return 'Builder';
    }
  });
  const [codeCopied, setCodeCopied] = useState(false);
  const [waitingJoin, setWaitingJoin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const authAccountRef = useRef<AuthAccountSummary | null>(null);
  authAccountRef.current = authAccount;
  const cloudSaveTimerRef = useRef<number | null>(null);
  const started = screen === 'playing';
  const [showTouchControls, setShowTouchControls] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);
  const [mapData, setMapData] = useState<MapSnapshot | null>(null);
  const [isBreakingActive, setIsBreakingActive] = useState(false);
  const [hudToast, setHudToast] = useState<string | null>(null);

  // Customizable HUD layout state (drag, resize, opacity per button)
  const [hudLayout, setHudLayout] = useState<HudLayout>(() => loadHudLayout());
  const [hudBackup, setHudBackup] = useState<HudLayout | null>(null);
  const [hudEditMode, setHudEditMode] = useState(false);
  const [selectedHudId, setSelectedHudId] = useState<HudControlId>('break');

  const [snap, setSnap] = useState<EngineSnapshot>({
    selectedBlock: DEFAULT_HOTBAR_BLOCKS[0],
    activeSlot: 0,
    hotbar: [...DEFAULT_HOTBAR_BLOCKS],
    targetBlock: null,
    targetCanBreak: false,
    targetIsDoor: false,
    targetIsWindow: false,
    targetDoorOpen: false,
    cameraMode: 'first',
    isDay: true,
    settings: { ...DEFAULT_SETTINGS },
    icons: {} as Record<BlockId, string>,
    pos: { x: 0, y: 11, z: 3 },
    zoomLevel: 1,
    inJungle: false,
    multiplayer: {
      status: 'idle',
      roomCode: null,
      playerName: 'Builder',
      playerCount: 1,
      peers: [],
      error: null,
    },
  });

  // Track portrait <-> landscape transitions so the game always stays wide like Free Fire.
  useEffect(() => {
    const syncOrientation = () => {
      const rot = isAutoRotatedPortrait();
      setStageRotated(rot);
      requestAnimationFrame(() => {
        engineRef.current?.setStageRotated(rot);
        engineRef.current?.forceResize();
      });
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  // Init 3D engine AFTER the first paint so the red RG PROJECT splash screen appears instantly on 1GB/2GB RAM phones
  const [engineReady, setEngineReady] = useState(false);
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let cancelled = false;
    let engine: VoxelGameEngine | null = null;
    const startTimer = window.setTimeout(() => {
      if (cancelled) return;
      engine = new VoxelGameEngine(el, (nextSnap) => {
        setSnap(nextSnap);
      });
      engine.setStageRotated(isAutoRotatedPortrait());
      engineRef.current = engine;
      setEngineReady(true);
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSplitScreenLook(showTouchControls);
  }, [showTouchControls]);

  const showToast = useCallback((msg: string) => {
    setHudToast(msg);
    window.setTimeout(() => {
      setHudToast((prev) => (prev === msg ? null : prev));
    }, 1600);
  }, []);

  const enterWorld = useCallback(() => {
    requestLandscapeFullscreen();
    setScreen('playing');
    engineRef.current?.startGame();
    engineRef.current?.setSplitScreenLook(showTouchControls);
    window.setTimeout(() => {
      engineRef.current?.forceResize();
    }, 120);
  }, [showTouchControls]);

  const flushCloudSave = useCallback(async () => {
    const acct = authAccountRef.current;
    const engine = engineRef.current;
    if (!acct || !engine || !auth.currentUser) return;
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    try {
      await saveCloudVillage(acct.uid, engine.getVillageSaveData());
    } catch {
      // Structured error logged in handleFirestoreError; localStorage/IndexedDB backup remains intact
    }
  }, []);

  const scheduleCloudSave = useCallback(() => {
    if (!authAccountRef.current || !auth.currentUser) return;
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }
    cloudSaveTimerRef.current = window.setTimeout(() => {
      cloudSaveTimerRef.current = null;
      void flushCloudSave();
    }, 1200);
  }, [flushCloudSave]);

  // Attach cloud mutation listener once engine is ready and flush saves when exiting/backgrounding
  useEffect(() => {
    if (!engineReady || !engineRef.current) return;
    engineRef.current.setWorldMutatedListener(scheduleCloudSave);
    const onHide = () => {
      void flushCloudSave();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      engineRef.current?.setWorldMutatedListener(undefined);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      if (cloudSaveTimerRef.current !== null) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [engineReady, flushCloudSave, scheduleCloudSave]);

  // Sync Firebase Auth session and persist login in localStorage so user stays logged in next time
  useEffect(() => {
    if (!engineReady) return;
    const cached = loadSavedAuth();
    if (cached) {
      setAuthAccount(cached);
      setPlayerName(cached.displayName);
      engineRef.current?.setMultiplayerName(cached.displayName);
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // Keep localStorage-saved login active until user explicitly logs out in Settings
        return;
      }
      const providerId = user.providerData[0]?.providerId || '';
      const provider: AuthProviderKind = providerId.includes('facebook') ? 'facebook' : 'google';
      const fallbackName = (user.displayName || playerName || 'Builder').trim().slice(0, 18);
      try {
        const profile = await loadOrCreateUserProfile(user.uid, fallbackName, provider);
        const summary: AuthAccountSummary = {
          uid: user.uid,
          displayName: profile.displayName,
          provider: profile.provider,
        };
        saveSavedAuth(summary);
        setAuthAccount(summary);
        setPlayerName(profile.displayName);
        engineRef.current?.setMultiplayerName(profile.displayName);

        const cloudVillage = await loadCloudVillage(user.uid);
        if (cloudVillage && engineRef.current) {
          engineRef.current.applyCloudVillage(cloudVillage);
          setAuthMessage('Account & saved village loaded!');
        } else if (engineRef.current) {
          await saveCloudVillage(user.uid, engineRef.current.getVillageSaveData());
          setAuthMessage('Cloud save ready! Your houses save automatically.');
        }
      } catch {
        const fallbackSummary: AuthAccountSummary = {
          uid: user.uid,
          displayName: fallbackName,
          provider,
        };
        saveSavedAuth(fallbackSummary);
        setAuthAccount(fallbackSummary);
        setAuthMessage('Signed in. Local save active; cloud sync retrying.');
      }
    });
    return unsub;
  }, [engineReady]);

  const handleSocialLogin = useCallback(
    async (providerKind: AuthProviderKind) => {
      setAuthLoading(true);
      setAuthMessage(null);
      try {
        const provider = providerKind === 'facebook' ? facebookProvider : googleProvider;
        const cred = await signInWithPopup(auth, provider);
        const cleanName = (cred.user.displayName || playerName || 'Builder').trim().slice(0, 18);
        const summary: AuthAccountSummary = {
          uid: cred.user.uid,
          displayName: cleanName,
          provider: providerKind,
        };
        saveSavedAuth(summary);
        setAuthAccount(summary);
        setPlayerName(cleanName);
        engineRef.current?.setMultiplayerName(cleanName);
        showToast(
          providerKind === 'facebook'
            ? 'Signed in with Facebook'
            : 'Signed in with Google',
        );
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'auth/popup-closed-by-user') {
          setAuthMessage('Sign-in cancelled.');
        } else if (code === 'auth/operation-not-allowed') {
          setAuthMessage(
            providerKind === 'facebook'
              ? 'Facebook sign-in needs to be enabled in Firebase Console (Authentication → Sign-in method → Facebook).'
              : 'Google sign-in needs to be enabled in Firebase Console.',
          );
        } else if (code === 'auth/unauthorized-domain') {
          setAuthMessage('Add this app domain to Firebase Console → Authentication → Settings → Authorized domains.');
        } else if (code === 'auth/account-exists-with-different-credential') {
          setAuthMessage('This email is already linked to another login button. Try Google.');
        } else {
          setAuthMessage('Could not sign in right now. You can still tap PLAY.');
        }
      } finally {
        setAuthLoading(false);
      }
    },
    [playerName, showToast],
  );

  const handleSignOut = useCallback(async () => {
    await flushCloudSave();
    clearSavedAuth();
    await signOut(auth).catch(() => {});
    setAuthAccount(null);
    setAuthMessage(null);
    setSettingsOpen(false);
    engineRef.current?.stopGame();
    setScreen('login');
    showToast('Logged out');
  }, [flushCloudSave, showToast]);

  const handleLoginPlay = useCallback(
    (name: string) => {
      requestLandscapeFullscreen();
      setPlayerName(name);
      engineRef.current?.setMultiplayerName(name);
      if (authAccountRef.current) {
        saveSavedAuth({
          ...authAccountRef.current,
          displayName: name,
        });
        if (auth.currentUser) {
          void saveUserDisplayName(
            authAccountRef.current.uid,
            name,
            authAccountRef.current.provider,
          ).catch(() => {});
        }
      }
      setScreen('rooms');
    },
    [],
  );

  const handleHubCreateRoom = useCallback(() => {
    engineRef.current?.setMultiplayerName(playerName);
    engineRef.current?.createMultiplayerRoom();
    enterWorld();
    setMultiplayerOpen(true);
  }, [enterWorld, playerName]);

  const handleHubJoinRoom = useCallback(
    (code: string) => {
      engineRef.current?.setMultiplayerName(playerName);
      setWaitingJoin(true);
      engineRef.current?.joinMultiplayerRoom(code);
    },
    [playerName],
  );

  // Enter the village automatically as soon as Join Room succeeds!
  useEffect(() => {
    if (!waitingJoin) return;
    if (snap.multiplayer.status === 'guest') {
      setWaitingJoin(false);
      enterWorld();
      showToast('Joined village room!');
    } else if (snap.multiplayer.status === 'error') {
      setWaitingJoin(false);
    }
  }, [enterWorld, showToast, snap.multiplayer.status, waitingJoin]);

  const handleCopyRoomCode = useCallback(() => {
    const code = snap.multiplayer.roomCode;
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCodeCopied(true);
    showToast(`Copied room code: ${code}`);
    window.setTimeout(() => setCodeCopied(false), 1500);
  }, [showToast, snap.multiplayer.roomCode]);

  const handleMoveVector = useCallback((x: number, y: number) => {
    engineRef.current?.setMoveTouchVector(x, y);
  }, []);

  const handleSelectHotbarSlot = useCallback((index: number) => {
    engineRef.current?.selectHotbarSlot(index);
  }, []);

  const handleEquipBlock = useCallback((id: BlockId) => {
    engineRef.current?.equipBlockFromInventory(id);
  }, []);

  const handleSpawnAnimal = useCallback((kind: AnimalKind) => {
    engineRef.current?.spawnAnimalInFront(kind);
  }, []);

  const handleOpenMap = useCallback(() => {
    if (!engineRef.current) return;
    setMapData(engineRef.current.getMapData());
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
  }, []);

  const handleApplyOpacityAll = useCallback((opacity: number) => {
    setHudLayout((prev) => {
      const next = cloneHudLayout(prev);
      for (const id of HUD_CONTROL_IDS) {
        next[id].opacity = opacity;
      }
      saveHudLayout(next);
      return next;
    });
  }, []);

  const handleOpenHudEditor = useCallback(() => {
    setSettingsOpen(false);
    setInventoryOpen(false);
    setMultiplayerOpen(false);
    setMapData(null);
    setHudBackup(cloneHudLayout(hudLayout));
    setHudEditMode(true);
  }, [hudLayout]);

  const handleCancelHudEditor = useCallback(() => {
    if (hudBackup) {
      setHudLayout(hudBackup);
    }
    setHudBackup(null);
    setHudEditMode(false);
  }, [hudBackup]);

  const handleSaveHudEditor = useCallback(() => {
    saveHudLayout(hudLayout);
    setHudBackup(null);
    setHudEditMode(false);
    showToast('HUD layout saved');
  }, [hudLayout, showToast]);

  const handleResetHudLayout = useCallback(() => {
    setHudLayout(cloneHudLayout(DEFAULT_HUD_LAYOUT));
    showToast('Reset to default layout');
  }, [showToast]);

  const handleStartDragHud = useCallback(
    (id: HudControlId, e: React.PointerEvent<HTMLElement>) => {
      if (!hudEditMode) return;
      e.stopPropagation();
      e.preventDefault();
      setSelectedHudId(id);
      const pt = clientToStagePoint(e.clientX, e.clientY, stageRef.current, stageRotated);
      const cur = hudLayout[id];
      const curPxX = cur.x * pt.width;
      const curPxY = cur.y * pt.height;
      dragHudRef.current = {
        id,
        pointerId: e.pointerId,
        offsetX: curPxX - pt.x,
        offsetY: curPxY - pt.y,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore unsupported capture
      }
    },
    [hudEditMode, hudLayout, stageRotated],
  );

  const handleMoveDragHud = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragHudRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      e.stopPropagation();
      const pt = clientToStagePoint(e.clientX, e.clientY, stageRef.current, stageRotated);
      const nx = clamp((pt.x + drag.offsetX) / Math.max(1, pt.width), 0.04, 0.96);
      const ny = clamp((pt.y + drag.offsetY) / Math.max(1, pt.height), 0.05, 0.95);
      setHudLayout((prev) => ({
        ...prev,
        [drag.id]: { ...prev[drag.id], x: nx, y: ny },
      }));
    },
    [stageRotated],
  );

  const handleEndDragHud = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const drag = dragHudRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    dragHudRef.current = null;
  }, []);

  // Right-side Free Fire camera look area (also supports quick tap to open/close doors!)
  const handleLookDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    lookStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore unsupported capture
    }
  }, []);

  const handleLookMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerId !== lookPointerIdRef.current) return;
      e.stopPropagation();
      const rawDx = e.clientX - lookLastRef.current.x;
      const rawDy = e.clientY - lookLastRef.current.y;
      lookLastRef.current = { x: e.clientX, y: e.clientY };
      const { dx, dy } = clientDeltaToStage(rawDx, rawDy, stageRotated);
      engineRef.current?.lookByDelta(dx, dy, e.pointerType === 'touch');
    },
    [stageRotated],
  );

  const handleLookEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerIdRef.current) return;
    e.stopPropagation();
    const moved = Math.hypot(
      e.clientX - lookStartRef.current.x,
      e.clientY - lookStartRef.current.y,
    );
    const elapsed = performance.now() - lookStartRef.current.t;
    if (moved < 12 && elapsed < 300) {
      // Quick tap on right side: open/close door if tapped, otherwise Jump!
      const toggledDoor = engineRef.current?.tryToggleDoorAtClientPoint(e.clientX, e.clientY);
      if (!toggledDoor) {
        engineRef.current?.triggerJump();
      }
    }
    lookPointerIdRef.current = null;
  }, []);

  const handleBreakStart = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (hudEditMode) return;
      e.stopPropagation();
      breakPointerIdRef.current = e.pointerId;
      breakLastRef.current = { x: e.clientX, y: e.clientY };
      setIsBreakingActive(true);
      engineRef.current?.setBreakHeld(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore unsupported capture
      }
    },
    [hudEditMode],
  );

  const handleBreakMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (hudEditMode || e.pointerId !== breakPointerIdRef.current) return;
      e.stopPropagation();
      const rawDx = e.clientX - breakLastRef.current.x;
      const rawDy = e.clientY - breakLastRef.current.y;
      breakLastRef.current = { x: e.clientX, y: e.clientY };
      const { dx, dy } = clientDeltaToStage(rawDx, rawDy, stageRotated);
      engineRef.current?.lookByDelta(dx, dy, e.pointerType === 'touch');
    },
    [hudEditMode, stageRotated],
  );

  const handleBreakEnd = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (hudEditMode || e.pointerId !== breakPointerIdRef.current) return;
      e.stopPropagation();
      breakPointerIdRef.current = null;
      setIsBreakingActive(false);
      engineRef.current?.setBreakHeld(false);
    },
    [hudEditMode],
  );


  const handleBuildStart = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (hudEditMode) return;
      e.stopPropagation();
      engineRef.current?.triggerPlace();
    },
    [hudEditMode],
  );

  const targetName =
    snap.targetBlock !== null ? BLOCK_DEFS[snap.targetBlock].name : null;

  const globalSize = snap.settings.controlsSize;

  const controlWrapperStyle = (id: HudControlId, useGlobalScale = false): React.CSSProperties => {
    const cfg = hudLayout[id];
    const scale = cfg.scale * (useGlobalScale ? globalSize : 1);
    return {
      left: `${cfg.x * 100}%`,
      top: `${cfg.y * 100}%`,
      transform: `translate(-50%, -50%) scale(${scale})`,
      opacity: cfg.opacity,
      touchAction: 'none',
    };
  };

  const editRingClass = (id: HudControlId) =>
    hudEditMode
      ? selectedHudId === id
        ? 'ring-2 ring-[#f7c948] ring-offset-1 ring-offset-black/40 cursor-move'
        : 'ring-1 ring-white/55 cursor-move'
      : '';

  // Auto-landscape stage style: when opened on a portrait phone, force wide landscape immediately like Free Fire!
  const stageStyle: React.CSSProperties = stageRotated
    ? {
        position: 'fixed',
        width: '100dvh',
        height: '100dvw',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
      }
    : {
        position: 'relative',
        width: '100%',
        height: '100%',
      };

  return (
    <div className="h-full w-full overflow-hidden bg-[#0e1620]">
      <div
        ref={stageRef}
        style={stageStyle}
        className="overflow-hidden bg-[#74b6f5]"
      >
        <div
          ref={mountRef}
          className="absolute inset-0 h-full w-full cursor-crosshair"
        />

        {/* 2-Second Red RG PROJECT Splash Screen */}
        {screen === 'splash' && (
          <SplashScreen ready={engineReady} onDone={() => setScreen('login')} />
        )}

        {/* Login Screen with big blocky voxel character in front of live 3D village */}
        {screen === 'login' && (
          <LoginScreen
            initialName={playerName}
            onPlay={handleLoginPlay}
            authAccount={authAccount}
            authLoading={authLoading}
            authMessage={authMessage}
            onGoogleLogin={() => void handleSocialLogin('google')}
            onFacebookLogin={() => void handleSocialLogin('facebook')}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {/* Post-PLAY Room Selection Hub (Create Room / Join Room / Play Solo) */}
        {screen === 'rooms' && (
          <RoomHubModal
            playerName={playerName}
            mpState={snap.multiplayer}
            onCreateRoom={handleHubCreateRoom}
            onJoinRoom={handleHubJoinRoom}
            onPlaySolo={enterWorld}
            onBack={() => setScreen('login')}
          />
        )}

        {/* Active Gameplay HUD */}
        {started && (
          <div className="pointer-events-none absolute inset-0 z-10">
            {/* Very subtle alignment grid during HUD Edit Mode */}
            {hudEditMode && (
              <div
                aria-hidden="true"
                className="pointer-events-auto absolute inset-0 z-10 bg-[#071018]/28"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                  backgroundSize: '12.5% 12.5%',
                }}
              />
            )}

            {/* Free Fire Split-Screen Touch Zones (disabled while editing HUD layout) */}
            {showTouchControls && !hudEditMode && (
              <>
                <TouchJoystick
                  onChange={handleMoveVector}
                  stageRef={stageRef}
                  stageRotated={stageRotated}
                  scale={hudLayout.joystick.scale * globalSize}
                  opacity={hudLayout.joystick.opacity}
                  centerXNorm={hudLayout.joystick.x}
                  centerYNorm={hudLayout.joystick.y}
                />
                <div
                  role="application"
                  aria-label="Camera look area"
                  onPointerDown={handleLookDown}
                  onPointerMove={handleLookMove}
                  onPointerUp={handleLookEnd}
                  onPointerCancel={handleLookEnd}
                  style={{ touchAction: 'none' }}
                  className="pointer-events-auto absolute bottom-0 right-0 top-12 w-1/2 cursor-grab active:cursor-grabbing"
                />
              </>
            )}

            {/* Editable Joystick Placeholder when in HUD Edit Mode */}
            {hudEditMode && (
              <div
                role="button"
                aria-label="Move Walk Joystick"
                onPointerDown={(e) => handleStartDragHud('joystick', e)}
                onPointerMove={handleMoveDragHud}
                onPointerUp={handleEndDragHud}
                onPointerCancel={handleEndDragHud}
                style={controlWrapperStyle('joystick', true)}
                className={`pointer-events-auto absolute z-30 flex h-[112px] w-[112px] items-center justify-center rounded-full border-2 border-white/60 bg-[#0f1720]/55 text-xs font-bold text-white ${editRingClass('joystick')}`}
              >
                <span>Joystick</span>
              </div>
            )}

            {/* Minimal Top-Left Brand + Smooth Zoom Controls + Live Room Code + Target Block */}
            {!hudEditMode && (
              <div className="pt-safe pl-safe pointer-events-none absolute left-0 top-0 z-20 flex flex-col items-start gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-black tracking-wide text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] sm:text-xl">
                    RG CRAFT
                  </span>
                  {snap.inJungle && (
                    <span className="rounded bg-[#173b21]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#9cf5a8] border border-[#54c469]/45">
                      DARK JUNGLE
                    </span>
                  )}
                </div>
                <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/25 bg-[#121920]/78 p-0.5 shadow-md">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    title="Zoom out (-)"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setZoomHold(1);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setZoomHold(0);
                    }}
                    onPointerLeave={() => engineRef.current?.setZoomHold(0)}
                    onPointerCancel={() => engineRef.current?.setZoomHold(0)}
                    onClick={() => engineRef.current?.zoomBy(0.28)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-white hover:bg-white/15 active:bg-white/25"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetZoom()}
                    title="Reset zoom (0)"
                    className="min-w-[34px] cursor-pointer rounded px-1 font-mono text-[10px] font-bold tabular-nums text-[#f7c948] hover:bg-white/10"
                  >
                    {snap.zoomLevel >= 1 ? `${snap.zoomLevel.toFixed(1)}×` : `${Math.round(snap.zoomLevel * 100)}%`}
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    title="Zoom in (+)"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setZoomHold(-1);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setZoomHold(0);
                    }}
                    onPointerLeave={() => engineRef.current?.setZoomHold(0)}
                    onPointerCancel={() => engineRef.current?.setZoomHold(0)}
                    onClick={() => engineRef.current?.zoomBy(-0.28)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-white hover:bg-white/15 active:bg-white/25"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>
                {(snap.multiplayer.status === 'host' || snap.multiplayer.status === 'guest') &&
                  snap.multiplayer.roomCode && (
                    <button
                      type="button"
                      onClick={handleCopyRoomCode}
                      aria-label="Copy room code"
                      className="pointer-events-auto flex cursor-pointer items-center gap-1 rounded-lg border border-[#f7c948]/55 bg-[#101820]/82 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#f7c948] shadow-md hover:bg-[#182430]"
                    >
                      <span>CODE: {snap.multiplayer.roomCode}</span>
                      {codeCopied ? (
                        <Check className="h-3 w-3 text-[#42c76b]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  )}
                {targetName && (
                  <span className="text-xs font-semibold text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                    {targetName}
                  </span>
                )}
              </div>
            )}

            {/* Small Black Dot Center Crosshair */}
            {!hudEditMode && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={`h-[5px] w-[5px] rounded-full bg-black/90 transition-transform duration-100 ${
                    snap.targetBlock !== null ? 'scale-125' : 'scale-100'
                  }`}
                />
              </div>
            )}

            {/* Contextual Open / Close Button when looking at a door or glass window */}
            {!hudEditMode && (snap.targetIsDoor || snap.targetIsWindow) && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleTargetedDoor()}
                className="pointer-events-auto absolute left-1/2 top-[60%] z-30 flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-xl border border-white/40 bg-[#121c26]/88 px-3.5 py-2 text-xs font-bold text-[#f7c948] shadow-[0_6px_20px_rgba(0,0,0,0.42)] hover:bg-[#1a2836]"
              >
                {snap.targetIsWindow ? (
                  <Columns2 className="h-4 w-4" />
                ) : (
                  <DoorOpen className="h-4 w-4" />
                )}
                <span>
                  {snap.targetIsWindow
                    ? snap.targetDoorOpen
                      ? 'Close Window'
                      : 'Open Window'
                    : snap.targetDoorOpen
                      ? 'Close Door'
                      : 'Open Door'}
                </span>
              </button>
            )}

            {/* Saved HUD Toast */}
            {hudToast && (
              <div className="pointer-events-none absolute left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl bg-[#101821]/92 px-3.5 py-1.5 text-xs font-bold text-[#f7c948] shadow-lg">
                {hudToast}
              </div>
            )}

            {/* === INDIVIDUALLY POSITIONABLE, RESIZABLE & OPACITY-CONTROLLED BUTTONS === */}

            {/* Multiplayer Rooms Button */}
            <div
              onPointerDown={(e) => handleStartDragHud('multi', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('multi')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('multi')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && setMultiplayerOpen(true)}
                aria-label="Open multiplayer rooms"
                title="Multiplayer Rooms"
                className={`flex h-9 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                  snap.multiplayer.status === 'host' || snap.multiplayer.status === 'guest'
                    ? 'border-white/55 bg-[#4ec9f5] text-[#0f1c26]'
                    : 'border-white/25 bg-[#121920]/80 text-white hover:bg-[#121920]/95'
                }`}
              >
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {snap.multiplayer.status === 'host' || snap.multiplayer.status === 'guest'
                    ? `${snap.multiplayer.playerCount}`
                    : 'Rooms'}
                </span>
              </button>
            </div>

            {/* Map Button */}
            <div
              onPointerDown={(e) => handleStartDragHud('map', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('map')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('map')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && handleOpenMap()}
                aria-label="Open map"
                title="Map"
                className="flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-white/25 bg-[#121920]/80 px-2.5 text-xs font-bold text-white transition-colors hover:bg-[#121920]/95"
              >
                <MapIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Map</span>
              </button>
            </div>


            {/* Camera 1P/3P Button */}
            <div
              onPointerDown={(e) => handleStartDragHud('camera', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('camera')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('camera')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && engineRef.current?.toggleCameraMode()}
                aria-label="Toggle camera view"
                title="Camera view (C)"
                className={`flex h-9 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                  snap.cameraMode === 'third'
                    ? 'border-white/55 bg-[#f7c948] text-[#182026]'
                    : 'border-white/25 bg-[#121920]/80 text-white hover:bg-[#121920]/95'
                }`}
              >
                <Camera className="h-4 w-4" />
                <span>{snap.cameraMode === 'first' ? '1P' : '3P'}</span>
              </button>
            </div>

            {/* Day / Night Button */}
            <div
              onPointerDown={(e) => handleStartDragHud('dayNight', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('dayNight')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('dayNight')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && engineRef.current?.toggleDayNight()}
                aria-label={snap.isDay ? 'Switch to night' : 'Switch to day'}
                title={snap.isDay ? 'Switch to night' : 'Switch to day'}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-[#121920]/80 text-white transition-colors hover:bg-[#121920]/95"
              >
                {snap.isDay ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <Sun className="h-4 w-4 text-[#f7c948]" />
                )}
              </button>
            </div>

            {/* Settings Button */}
            <div
              onPointerDown={(e) => handleStartDragHud('settings', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('settings')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('settings')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && setSettingsOpen(true)}
                aria-label="Open settings"
                title="Settings"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-[#121920]/80 text-white transition-colors hover:bg-[#121920]/95"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>

            {/* Touch Action Buttons (each independently draggable & resizable!) */}
            {(showTouchControls || hudEditMode) && (
              <>
                {/* Big Round Jump Button on the right side */}
                <div
                  onPointerDown={(e) => handleStartDragHud('jump', e)}
                  onPointerMove={handleMoveDragHud}
                  onPointerUp={handleEndDragHud}
                  onPointerCancel={handleEndDragHud}
                  style={controlWrapperStyle('jump', true)}
                  className={`pointer-events-auto absolute z-30 rounded-full ${editRingClass('jump')}`}
                >
                  <button
                    type="button"
                    aria-label="Jump"
                    onPointerDown={(e) => {
                      if (hudEditMode) return;
                      e.stopPropagation();
                      engineRef.current?.setJumpHeld(true);
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore unsupported capture
                      }
                    }}
                    onPointerUp={(e) => {
                      if (hudEditMode) return;
                      e.stopPropagation();
                      engineRef.current?.setJumpHeld(false);
                    }}
                    onPointerCancel={(e) => {
                      if (hudEditMode) return;
                      e.stopPropagation();
                      engineRef.current?.setJumpHeld(false);
                    }}
                    style={{ touchAction: 'none' }}
                    className="flex h-[70px] w-[70px] cursor-pointer flex-col items-center justify-center rounded-full border-2 border-white/80 bg-gradient-to-b from-[#ffdf6e] via-[#f7c948] to-[#d99d1e] text-[#172028] shadow-[0_10px_26px_rgba(0,0,0,0.42),inset_0_2px_0_rgba(255,255,255,0.65)] transition-transform active:scale-90"
                  >
                    <ArrowUp className="h-7 w-7 stroke-[3]" />
                    <span className="-mt-0.5 text-[11px] font-extrabold leading-none">
                      Jump
                    </span>
                  </button>
                </div>

                {/* Build (Place Block) Button */}
                <div
                  onPointerDown={(e) => handleStartDragHud('build', e)}
                  onPointerMove={handleMoveDragHud}
                  onPointerUp={handleEndDragHud}
                  onPointerCancel={handleEndDragHud}
                  style={controlWrapperStyle('build', true)}
                  className={`pointer-events-auto absolute z-30 rounded-full ${editRingClass('build')}`}
                >
                  <button
                    type="button"
                    aria-label="Build block"
                    onPointerDown={handleBuildStart}
                    style={{ touchAction: 'none' }}
                    className="flex h-[60px] w-[60px] cursor-pointer flex-col items-center justify-center rounded-full border-2 border-white/40 bg-[#1e4a33]/88 text-white shadow-[0_8px_20px_rgba(0,0,0,0.3)] active:scale-95 active:bg-[#3f9e59]"
                  >
                    <Hammer className="h-5 w-5" />
                    <span className="mt-0.5 text-[10px] font-bold leading-none">
                      Build
                    </span>
                  </button>
                </div>

                {/* Break Button (hold & drag thumb to aim) */}
                <div
                  onPointerDown={(e) => handleStartDragHud('break', e)}
                  onPointerMove={handleMoveDragHud}
                  onPointerUp={handleEndDragHud}
                  onPointerCancel={handleEndDragHud}
                  style={controlWrapperStyle('break', true)}
                  className={`pointer-events-auto absolute z-30 rounded-full ${editRingClass('break')}`}
                >
                  <button
                    type="button"
                    aria-label="Break block"
                    onPointerDown={handleBreakStart}
                    onPointerMove={handleBreakMove}
                    onPointerUp={handleBreakEnd}
                    onPointerCancel={handleBreakEnd}
                    style={{ touchAction: 'none' }}
                    className={`flex h-[74px] w-[74px] cursor-pointer flex-col items-center justify-center rounded-full border-2 text-white shadow-[0_10px_26px_rgba(0,0,0,0.36)] transition-transform ${
                      isBreakingActive
                        ? 'scale-95 border-white/85 bg-[#d94d42]/92'
                        : 'border-white/45 bg-[#1a222b]/84 hover:bg-[#242e39]/90'
                    }`}
                  >
                    <Pickaxe className="h-6 w-6" />
                    <span className="mt-0.5 text-[11px] font-bold leading-none">
                      Break
                    </span>
                  </button>
                </div>
              </>
            )}

            {/* Finger-Scrollable 8-Slot Hotbar with big shiny icons and unclipped full names */}
            <div
              onPointerDown={(e) => {
                if (hudEditMode) handleStartDragHud('hotbar', e);
                else e.stopPropagation();
              }}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={{
                ...controlWrapperStyle('hotbar'),
                touchAction: hudEditMode ? 'none' : 'pan-x',
              }}
              className={`pointer-events-auto absolute z-30 w-fit max-w-[66%] rounded-2xl border border-white/30 bg-[#101820]/88 p-1 shadow-[0_12px_30px_rgba(0,0,0,0.44),inset_0_1px_0_rgba(255,255,255,0.22)] sm:p-1.5 ${editRingClass('hotbar')}`}
            >
              <div
                style={{ touchAction: 'pan-x' }}
                className="hotbar-scroll flex items-center gap-1.5 overflow-x-auto px-0.5 sm:gap-2"
                role="toolbar"
                aria-label="8-slot block hotbar"
              >
                {snap.hotbar.map((blockId, idx) => {
                  const def = BLOCK_DEFS[blockId];
                  const active = snap.activeSlot === idx;
                  const iconUrl = snap.icons[blockId];
                  return (
                    <button
                      key={`${idx}-${blockId}`}
                      type="button"
                      onClick={() => !hudEditMode && handleSelectHotbarSlot(idx)}
                      aria-label={`Slot ${idx + 1}: ${def?.name ?? 'Block'}`}
                      aria-pressed={active}
                      className={`relative flex h-[60px] w-[70px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border bg-gradient-to-b px-1 py-0.5 transition-all duration-100 sm:h-[66px] sm:w-[76px] ${
                        active
                          ? 'scale-[1.03] border-[#f7c948] from-[#f7c948]/34 via-white/18 to-black/10 shadow-[0_0_14px_rgba(247,201,72,0.4),inset_0_1px_0_rgba(255,255,255,0.5)]'
                          : 'border-white/22 from-white/18 via-white/6 to-black/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] hover:from-white/26'
                      }`}
                    >
                      <span className="absolute left-1 top-0.5 hidden font-mono text-[8px] font-bold leading-none text-white/70 sm:block">
                        {idx + 1}
                      </span>
                      {iconUrl ? (
                        <img
                          src={iconUrl}
                          alt={def?.name ?? 'Block'}
                          draggable={false}
                          className="h-8 w-8 object-contain brightness-110 contrast-105 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] sm:h-9 sm:w-9"
                        />
                      ) : (
                        <span
                          className="h-7 w-7 rounded"
                          style={{ backgroundColor: def?.particleColor ?? '#fff' }}
                        />
                      )}
                      <span className="mt-1 whitespace-nowrap text-center text-[8.5px] font-extrabold leading-none tracking-[-0.01em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] sm:text-[9px]">
                        {def?.name ?? 'Block'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom-Right Inventory Grid Button (independently movable!) */}
            <div
              onPointerDown={(e) => handleStartDragHud('inventory', e)}
              onPointerMove={handleMoveDragHud}
              onPointerUp={handleEndDragHud}
              onPointerCancel={handleEndDragHud}
              style={controlWrapperStyle('inventory')}
              className={`pointer-events-auto absolute z-30 rounded-xl ${editRingClass('inventory')}`}
            >
              <button
                type="button"
                onClick={() => !hudEditMode && setInventoryOpen(true)}
                aria-label="Open inventory"
                title="Inventory"
                className="flex h-[46px] w-[46px] shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#f7c948]/85 bg-[#121920]/86 text-[#f7c948] shadow-[0_8px_22px_rgba(0,0,0,0.38)] transition-colors hover:bg-[#f7c948] hover:text-[#182026] active:scale-95 sm:h-[52px] sm:w-[52px]"
              >
                <LayoutGrid className="h-5 w-5" />
              </button>
            </div>

            {/* Floating HUD Editor Toolbar */}
            {hudEditMode && (
              <HudEditorBar
                selectedId={selectedHudId}
                config={hudLayout[selectedHudId]}
                onChangeScale={(scale) =>
                  setHudLayout((prev) => ({
                    ...prev,
                    [selectedHudId]: { ...prev[selectedHudId], scale },
                  }))
                }
                onChangeOpacity={(opacity) =>
                  setHudLayout((prev) => ({
                    ...prev,
                    [selectedHudId]: { ...prev[selectedHudId], opacity },
                  }))
                }
                onApplyOpacityAll={() => {
                  const op = hudLayout[selectedHudId].opacity;
                  setHudLayout((prev) => {
                    const next = cloneHudLayout(prev);
                    for (const id of HUD_CONTROL_IDS) next[id].opacity = op;
                    return next;
                  });
                  handleUpdateSettings({ controlsOpacity: op });
                  showToast(`Applied ${Math.round(op * 100)}% opacity to all`);
                }}
                onResetAll={handleResetHudLayout}
                onCancel={handleCancelHudEditor}
                onSave={handleSaveHudEditor}
              />
            )}

            {/* Inventory Modal */}
            {inventoryOpen && (
              <InventoryModal
                icons={snap.icons}
                selectedBlock={snap.selectedBlock}
                onSelectBlock={handleEquipBlock}
                onSpawnAnimal={handleSpawnAnimal}
                onClose={() => setInventoryOpen(false)}
              />
            )}

            {/* World Map Modal */}
            {mapData && (
              <MapModal
                mapData={mapData}
                onGoSpawn={() => engineRef.current?.resetPlayerToSpawn()}
                onGoJungle={() => engineRef.current?.goToJungle()}
                onClose={() => setMapData(null)}
              />
            )}

            {/* Multiplayer Rooms Modal */}
            {multiplayerOpen && (
              <MultiplayerModal
                state={snap.multiplayer}
                onSetName={(name) => engineRef.current?.setMultiplayerName(name)}
                onCreateRoom={() => engineRef.current?.createMultiplayerRoom()}
                onJoinRoom={(code) => engineRef.current?.joinMultiplayerRoom(code)}
                onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
                onClose={() => setMultiplayerOpen(false)}
              />
            )}

            {/* Settings Modal */}
            {settingsOpen && (
              <SettingsModal
                settings={snap.settings}
                onUpdate={handleUpdateSettings}
                onOpenHudEditor={handleOpenHudEditor}
                onApplyOpacityAll={handleApplyOpacityAll}
                onResetWorld={() => engineRef.current?.resetWorld()}
                onClose={() => setSettingsOpen(false)}
                showTouchControls={showTouchControls}
                onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
                authAccount={authAccount}
                onLogout={() => void handleSignOut()}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
