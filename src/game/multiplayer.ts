import Peer, { DataConnection } from 'peerjs';
import { BlockId } from './blocks';

const ROOM_PREFIX = 'blockfield-mp-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PLAYER_COLORS = [
  '#2e9cf5',
  '#f05b4d',
  '#42c76b',
  '#f5b333',
  '#9c68f0',
  '#ec5ba8',
  '#2ccad1',
];

export type MultiplayerStatus = 'idle' | 'creating' | 'joining' | 'host' | 'guest' | 'error';

export interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  blockId: BlockId;
  walking: boolean;
}

export interface MultiplayerState {
  status: MultiplayerStatus;
  roomCode: string | null;
  playerName: string;
  playerCount: number;
  peers: Array<{ id: string; name: string; color: string }>;
  error: string | null;
}

type NetMessage =
  | { type: 'hello'; id: string; name: string; color: string }
  | {
      type: 'init';
      edits: Array<[string, number]>;
      openDoors: string[];
      players: RemotePlayerState[];
    }
  | { type: 'move'; player: RemotePlayerState }
  | { type: 'block'; wx: number; wy: number; wz: number; id: BlockId }
  | { type: 'door'; wx: number; wy: number; wz: number; open: boolean }
  | { type: 'leave'; id: string };

export interface MultiplayerCallbacks {
  onStateChange: (state: MultiplayerState) => void;
  getWorldSnapshot: () => { edits: Array<[string, number]>; openDoors: string[] };
  getLocalPlayerState: () => Omit<RemotePlayerState, 'id' | 'name' | 'color'>;
  onWorldInit: (edits: Array<[string, number]>, openDoors: string[]) => void;
  onRemoteBlock: (wx: number, wy: number, wz: number, id: BlockId) => void;
  onRemoteDoor: (wx: number, wy: number, wz: number, open: boolean) => void;
  onRemotePlayer: (player: RemotePlayerState) => void;
  onRemotePlayerLeave: (id: string) => void;
}

function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function randomName(): string {
  return `Builder${Math.floor(100 + Math.random() * 899)}`;
}

function randomColor(): string {
  return PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];
}

export class MultiplayerManager {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private remotePlayers = new Map<string, RemotePlayerState>();

  private status: MultiplayerStatus = 'idle';
  private roomCode: string | null = null;
  private myId = '';
  private myName = randomName();
  private myColor = randomColor();
  private error: string | null = null;
  private moveTimer: number | null = null;

  private callbacks: MultiplayerCallbacks;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
    this.emitState();
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  public isConnected(): boolean {
    return this.status === 'host' || this.status === 'guest';
  }

  public getState(): MultiplayerState {
    const peerList: Array<{ id: string; name: string; color: string }> = [
      { id: this.myId || 'local', name: `${this.myName} (You)`, color: this.myColor },
    ];
    this.remotePlayers.forEach((p) => {
      peerList.push({ id: p.id, name: p.name, color: p.color });
    });
    return {
      status: this.status,
      roomCode: this.roomCode,
      playerName: this.myName,
      playerCount: peerList.length,
      peers: peerList,
      error: this.error,
    };
  }

  private emitState() {
    this.callbacks.onStateChange(this.getState());
  }

  public setPlayerName(name: string) {
    const trimmed = name.trim().slice(0, 18);
    if (trimmed) {
      this.myName = trimmed;
      this.emitState();
    }
  }

  public createRoom() {
    this.leaveRoom();
    const code = generateRoomCode();
    this.roomCode = code;
    this.status = 'creating';
    this.error = null;
    this.emitState();

    const peer = new Peer(`${ROOM_PREFIX}${code}`, {
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.peer !== peer) return;
      this.myId = id;
      this.status = 'host';
      this.error = null;
      this.startMoveLoop();
      this.emitState();
    });

    peer.on('connection', (conn) => {
      if (this.peer !== peer) return;
      this.setupHostGuestConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      this.error =
        err.type === 'unavailable-id'
          ? 'Code busy — tap Create Room again.'
          : 'Could not connect to room server. Check internet.';
      this.status = 'error';
      this.emitState();
    });

    peer.on('disconnected', () => {
      if (this.peer !== peer) return;
      try {
        peer.reconnect();
      } catch {
        // Ignore reconnect failures
      }
    });
  }

  public joinRoom(rawCode: string) {
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (code.length < 4) {
      this.status = 'error';
      this.error = 'Enter a valid 6-letter room code.';
      this.emitState();
      return;
    }

    this.leaveRoom();
    this.roomCode = code;
    this.status = 'joining';
    this.error = null;
    this.emitState();

    const peer = new Peer({
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.peer !== peer) return;
      this.myId = id;
      const conn = peer.connect(`${ROOM_PREFIX}${code}`, { reliable: true });
      this.hostConn = conn;

      const openTimeout = window.setTimeout(() => {
        if (this.status === 'joining') {
          this.status = 'error';
          this.error = 'Room not found. Double-check the code.';
          this.emitState();
        }
      }, 9000);

      conn.on('open', () => {
        window.clearTimeout(openTimeout);
        if (this.hostConn !== conn) return;
        this.status = 'guest';
        this.error = null;
        this.sendToHost({
          type: 'hello',
          id: this.myId,
          name: this.myName,
          color: this.myColor,
        });
        this.startMoveLoop();
        this.emitState();
      });

      conn.on('data', (raw) => {
        if (this.hostConn !== conn) return;
        this.handleMessageFromHost(raw as NetMessage);
      });

      conn.on('close', () => {
        window.clearTimeout(openTimeout);
        if (this.hostConn !== conn) return;
        this.error = 'Host closed the room.';
        this.leaveRoom(true);
      });

      conn.on('error', () => {
        window.clearTimeout(openTimeout);
        if (this.hostConn !== conn) return;
        this.status = 'error';
        this.error = 'Connection lost. Try joining again.';
        this.emitState();
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      this.status = 'error';
      this.error =
        err.type === 'peer-unavailable'
          ? 'Room code not found.'
          : 'Could not join room. Check your internet.';
      this.emitState();
    });
  }

  private setupHostGuestConnection(conn: DataConnection) {
    conn.on('open', () => {
      this.guestConns.set(conn.peer, conn);
    });

    conn.on('data', (raw) => {
      const msg = raw as NetMessage;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'hello') {
        const remote: RemotePlayerState = {
          id: conn.peer,
          name: String(msg.name || 'Player').slice(0, 18),
          color: typeof msg.color === 'string' ? msg.color : '#2e9cf5',
          ...this.callbacks.getLocalPlayerState(),
        };
        this.remotePlayers.set(conn.peer, remote);

        const snap = this.callbacks.getWorldSnapshot();
        const players: RemotePlayerState[] = [
          {
            id: this.myId,
            name: this.myName,
            color: this.myColor,
            ...this.callbacks.getLocalPlayerState(),
          },
        ];
        this.remotePlayers.forEach((p, pid) => {
          if (pid !== conn.peer) players.push(p);
        });

        try {
          conn.send({
            type: 'init',
            edits: snap.edits,
            openDoors: snap.openDoors,
            players,
          } satisfies NetMessage);
        } catch {
          // Ignore send errors on closing channel
        }

        this.emitState();
      } else if (msg.type === 'move') {
        const p: RemotePlayerState = { ...msg.player, id: conn.peer };
        this.remotePlayers.set(conn.peer, p);
        this.callbacks.onRemotePlayer(p);
        this.broadcastFromHost({ type: 'move', player: p }, conn.peer);
      } else if (msg.type === 'block') {
        this.callbacks.onRemoteBlock(msg.wx, msg.wy, msg.wz, msg.id);
        this.broadcastFromHost(msg, conn.peer);
      } else if (msg.type === 'door') {
        this.callbacks.onRemoteDoor(msg.wx, msg.wy, msg.wz, msg.open);
        this.broadcastFromHost(msg, conn.peer);
      }
    });

    const handleDisconnect = () => {
      this.guestConns.delete(conn.peer);
      if (this.remotePlayers.delete(conn.peer)) {
        this.callbacks.onRemotePlayerLeave(conn.peer);
        this.broadcastFromHost({ type: 'leave', id: conn.peer }, conn.peer);
        this.emitState();
      }
    };

    conn.on('close', handleDisconnect);
    conn.on('error', handleDisconnect);
  }

  private handleMessageFromHost(msg: NetMessage) {
    if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

    if (msg.type === 'init') {
      this.callbacks.onWorldInit(msg.edits, msg.openDoors);
      for (const p of msg.players) {
        if (p.id === this.myId) continue;
        this.remotePlayers.set(p.id, p);
        this.callbacks.onRemotePlayer(p);
      }
      this.emitState();
    } else if (msg.type === 'move') {
      if (msg.player.id === this.myId) return;
      const had = this.remotePlayers.has(msg.player.id);
      this.remotePlayers.set(msg.player.id, msg.player);
      this.callbacks.onRemotePlayer(msg.player);
      if (!had) this.emitState();
    } else if (msg.type === 'block') {
      this.callbacks.onRemoteBlock(msg.wx, msg.wy, msg.wz, msg.id);
    } else if (msg.type === 'door') {
      this.callbacks.onRemoteDoor(msg.wx, msg.wy, msg.wz, msg.open);
    } else if (msg.type === 'leave') {
      if (this.remotePlayers.delete(msg.id)) {
        this.callbacks.onRemotePlayerLeave(msg.id);
        this.emitState();
      }
    }
  }

  private broadcastFromHost(msg: NetMessage, excludePeerId?: string) {
    this.guestConns.forEach((conn, pid) => {
      if (pid === excludePeerId || !conn.open) return;
      try {
        conn.send(msg);
      } catch {
        // Ignore transient channel write errors
      }
    });
  }

  private sendToHost(msg: NetMessage) {
    if (!this.hostConn || !this.hostConn.open) return;
    try {
      this.hostConn.send(msg);
    } catch {
      // Ignore transient send errors
    }
  }

  public broadcastBlockEdit(wx: number, wy: number, wz: number, id: BlockId) {
    if (!this.isConnected()) return;
    const msg: NetMessage = { type: 'block', wx, wy, wz, id };
    if (this.status === 'host') this.broadcastFromHost(msg);
    else this.sendToHost(msg);
  }

  public broadcastDoorToggle(wx: number, wy: number, wz: number, open: boolean) {
    if (!this.isConnected()) return;
    const msg: NetMessage = { type: 'door', wx, wy, wz, open };
    if (this.status === 'host') this.broadcastFromHost(msg);
    else this.sendToHost(msg);
  }

  private startMoveLoop() {
    this.stopMoveLoop();
    this.moveTimer = window.setInterval(() => {
      if (!this.isConnected()) return;
      const p: RemotePlayerState = {
        id: this.myId,
        name: this.myName,
        color: this.myColor,
        ...this.callbacks.getLocalPlayerState(),
      };
      const msg: NetMessage = { type: 'move', player: p };
      if (this.status === 'host') this.broadcastFromHost(msg);
      else this.sendToHost(msg);
    }, 66);
  }

  private stopMoveLoop() {
    if (this.moveTimer !== null) {
      window.clearInterval(this.moveTimer);
      this.moveTimer = null;
    }
  }

  public leaveRoom(keepError = false) {
    this.stopMoveLoop();
    this.remotePlayers.forEach((_, id) => {
      this.callbacks.onRemotePlayerLeave(id);
    });
    this.remotePlayers.clear();

    this.guestConns.forEach((c) => {
      try {
        c.close();
      } catch {
        // Ignore
      }
    });
    this.guestConns.clear();

    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // Ignore
      }
      this.hostConn = null;
    }

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }

    this.roomCode = null;
    this.myId = '';
    if (!keepError) {
      this.status = 'idle';
      this.error = null;
    } else {
      this.status = 'error';
    }
    this.emitState();
  }

  public dispose() {
    this.leaveRoom();
  }
}
