/**
 * RESPONSABILIDADE: Lobby multiplayer. Mantém conexão Socket.IO, lista de salas, convites, presença e início da partida.
 */

import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { RoomSummary } from '@retro-arcade/shared'
import { PongOnlineGame } from '../games/PongOnlineGame'
import { apiRequest } from '../lib/api'

type RoomPlayer = { socketId: string; name: string; side: 'left' | 'right' }
type RoomUpdate = { room: RoomSummary | null; players: RoomPlayer[] }
type FriendItem = { id: string; user: { id: string; displayName: string } }
type FriendInvite = { senderName: string; roomCode: string; game: string }
type RoomAck = {
  ok: boolean
  error?: string
  room?: RoomSummary
  player?: { side: 'left' | 'right'; name: string }
}

const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

export function RoomLobby({ playerName, userId }: { playerName: string; userId?: string }) {
  const socketRef = useRef<Socket | null>(null)
  const roomRef = useRef<RoomSummary | null>(null)

  const [connected, setConnected] = useState(false)
  const [rooms, setRooms] = useState<RoomSummary[]>([])
  const [room, setRoom] = useState<RoomSummary | null>(null)
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [side, setSide] = useState<'left' | 'right'>('left')
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [matchOpen, setMatchOpen] = useState(false)
  const [friends, setFriends] = useState<FriendItem[]>([])
  const [incomingInvite, setIncomingInvite] = useState<FriendInvite | null>(null)
  const [inviteNotice, setInviteNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    let socket: Socket | null = null

    const connect = async () => {
      const socketToken = userId
        ? await apiRequest<{ token: string }>('/auth/socket-token')
            .then((response) => response.token)
            .catch(() => null)
        : null
      if (cancelled) return

      socket = io(SOCKET_URL, {
        autoConnect: false,
        withCredentials: true,
        transports: ['websocket', 'polling'],
        auth: socketToken ? { token: socketToken } : {},
      })
      socketRef.current = socket
      socket.on('connect', () => {
        setConnected(true)
        setError('')
        socket?.emit('room:list')
      })
      socket.on('disconnect', () => setConnected(false))
      socket.on('friend:invite', (invite: FriendInvite) => setIncomingInvite(invite))
      socket.on('connect_error', () => {
        setConnected(false)
        setError('Não foi possível conectar ao servidor multiplayer.')
      })
      socket.on('room:list:update', (payload: { rooms: RoomSummary[] }) => {
        setRooms(payload.rooms ?? [])
      })
      socket.on(
        'room:joined',
        (payload: { room: RoomSummary; player: { side: 'left' | 'right' } }) => {
          roomRef.current = payload.room
          setRoom(payload.room)
          setSide(payload.player.side)
          setError('')
        },
      )
      socket.on('room:updated', (payload: RoomUpdate) => {
        if (roomRef.current?.currentPlayers === 2 && payload.room?.currentPlayers === 1) {
          setError('O outro jogador saiu da sala. A partida foi encerrada.')
        }
        roomRef.current = payload.room
        setRoom(payload.room)
        const currentPlayer = payload.players?.find((player) => player.socketId === socket?.id)
        if (currentPlayer) setSide(currentPlayer.side)
        setPlayers(payload.players ?? [])
        if (payload.room?.currentPlayers !== 2) setMatchOpen(false)
      })
      socket.connect()
    }

    void connect()
    return () => {
      cancelled = true
      socket?.removeAllListeners()
      socket?.disconnect()
      if (socketRef.current === socket) socketRef.current = null
      setConnected(false)
    }
  }, [userId])

  useEffect(() => {
    roomRef.current = null
    setRoom(null)
    setPlayers([])
    setMatchOpen(false)
    if (!userId) {
      setFriends([])
      return
    }
    apiRequest<{ friends: FriendItem[] }>('/friends')
      .then((response) => setFriends(response.friends))
      .catch(() => setFriends([]))
  }, [userId])

  const createRoom = () => {
    setError('')
    socketRef.current?.emit('room:create', { visibility, playerName }, (response: RoomAck) => {
      if (!response?.ok) setError('Não foi possível criar a sala. Tente novamente.')
      else if (response.room) {
        roomRef.current = response.room
        setRoom(response.room)
        setSide('left')
        setCode(response.room.code)
      }
    })
  }

  const joinRoom = (roomCode: string) => {
    if (!roomCode.trim()) {
      setError('Informe o código da sala.')
      return
    }
    setError('')
    socketRef.current?.emit('room:join', { code: roomCode, playerName }, (response: RoomAck) => {
      if (!response?.ok) {
        setError(
          response?.error === 'ROOM_NOT_FOUND'
            ? 'Sala não encontrada. Confira o código.'
            : 'Essa sala já está cheia ou não aceita novos jogadores.',
        )
        return
      }
      if (response.room) {
        roomRef.current = response.room
        setRoom(response.room)
      }
      if (response.player) setSide(response.player.side)
      setCode('')
    })
  }

  const inviteFriend = (friendId: string) => {
    socketRef.current?.emit(
      'friend:invite',
      { friendId },
      (response: { ok: boolean; error?: string }) => {
        setInviteNotice(
          response?.ok
            ? 'Convite enviado!'
            : response?.error === 'FRIEND_OFFLINE'
              ? 'Seu amigo está offline.'
              : 'Não foi possível enviar o convite.',
        )
      },
    )
  }

  const acceptInvite = () => {
    if (!incomingInvite) return
    const invitedCode = incomingInvite.roomCode
    setIncomingInvite(null)
    joinRoom(invitedCode)
  }

  const leaveRoom = () => {
    socketRef.current?.emit('room:leave')
    roomRef.current = null
    setRoom(null)
    setPlayers([])
    setCode('')
    setMatchOpen(false)
  }

  if (room && matchOpen && socketRef.current) {
    return (
      <div className="room-lobby">
        <div className="room-connection">
          <span className="online-dot" /> PARTIDA ONLINE / SALA {room.code}
        </div>
        <PongOnlineGame
          socket={socketRef.current}
          side={side}
          roomCode={room.code}
          onExit={() => setMatchOpen(false)}
        />
      </div>
    )
  }

  return (
    <div className="room-lobby">
      {incomingInvite && (
        <div className="friend-invite-banner" role="alert">
          <div>
            <strong>{incomingInvite.senderName} chamou você para uma partida de Pong!</strong>
            <small>Sala {incomingInvite.roomCode}</small>
          </div>
          <button className="button-primary" onClick={acceptInvite}>
            Aceitar convite
          </button>
          <button className="friend-muted-button" onClick={() => setIncomingInvite(null)}>
            Agora não
          </button>
        </div>
      )}
      <div className="room-connection">
        <span className={connected ? 'online-dot' : 'offline-dot'} />
        {connected ? 'SERVIDOR MULTIPLAYER CONECTADO' : 'CONECTANDO AO MULTIPLAYER...'}
      </div>
      {room ? (
        <div className="room-active">
          <div className="room-active-heading">
            <div>
              <span className="section-kicker">
                {room.visibility === 'private' ? 'SALA PRIVADA' : 'SALA PÚBLICA'}
              </span>
              <h3>{room.code}</h3>
            </div>
            <button className="room-leave" onClick={leaveRoom}>
              Sair da sala
            </button>
          </div>
          <div className="room-player-list">
            <div>
              <b>1P</b>
              <span>
                {players.find((player) => player.side === 'left')?.name ??
                  (side === 'left' ? playerName : 'Aguardando...')}
              </span>
            </div>
            <div>
              <b>2P</b>
              <span>
                {players.find((player) => player.side === 'right')?.name ??
                  (side === 'right' ? playerName : 'Aguardando...')}
              </span>
            </div>
          </div>
          {room.currentPlayers < 2 && userId && friends.length > 0 && (
            <div className="room-friend-invites">
              <strong>CONVIDAR AMIGOS</strong>
              {friends.map((friend) => (
                <div className="room-friend-row" key={friend.user.id}>
                  <span>{friend.user.displayName}</span>
                  <button onClick={() => inviteFriend(friend.user.id)}>Convidar</button>
                </div>
              ))}
              {inviteNotice && <small role="status">{inviteNotice}</small>}
            </div>
          )}
          <p>
            {room.currentPlayers < 2
              ? 'Compartilhe o código com seu amigo para ele entrar.'
              : 'Dois jogadores conectados! A partida online está pronta.'}
          </p>
          {room.currentPlayers === 2 && (
            <button className="button-primary room-start" onClick={() => setMatchOpen(true)}>
              ▶ Jogar Pong online
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="room-create-panel">
            <div className="room-visibility" role="group" aria-label="Visibilidade da sala">
              <button
                className={visibility === 'public' ? 'selected' : ''}
                onClick={() => setVisibility('public')}
              >
                Pública
              </button>
              <button
                className={visibility === 'private' ? 'selected' : ''}
                onClick={() => setVisibility('private')}
              >
                Privada
              </button>
            </div>
            <button className="button-primary" onClick={createRoom} disabled={!connected}>
              ＋ Criar sala {visibility === 'private' ? 'privada' : 'pública'}
            </button>
          </div>
          <div className="room-join-panel">
            <input
              aria-label="Código da sala"
              placeholder="Código da sala"
              value={code}
              maxLength={6}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <button onClick={() => joinRoom(code)} disabled={!connected}>
              Entrar
            </button>
          </div>
          <div className="room-public-list">
            <div className="room-list-heading">
              <span>SALAS PÚBLICAS</span>
              <b>{rooms.length}</b>
            </div>
            {rooms.length ? (
              rooms.map((item) => (
                <div className="room-list-item" key={item.id}>
                  <span>
                    <b>{item.code}</b>
                    <small>
                      {item.currentPlayers}/{item.maxPlayers} jogadores
                    </small>
                  </span>
                  <button
                    onClick={() => joinRoom(item.code)}
                    disabled={!connected || item.currentPlayers >= item.maxPlayers}
                  >
                    Entrar
                  </button>
                </div>
              ))
            ) : (
              <p>Nenhuma sala pública disponível. Crie a primeira!</p>
            )}
          </div>
        </>
      )}
      {error && (
        <p className="room-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
