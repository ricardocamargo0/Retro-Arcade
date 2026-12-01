/**
 * RESPONSABILIDADE: Abstração WebRTC P2P. Negocia conexão, processa candidatos ICE e envia mensagens por DataChannels.
 */

import type { Socket } from 'socket.io-client'
import { apiRequest } from '../lib/api'

export type PeerSignal = {
  description?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

export type PeerMessage = { type: string; [key: string]: unknown }
type PeerStatus = 'connecting' | 'connected' | 'disconnected' | 'failed'

export class PeerSession<TMessage extends PeerMessage = PeerMessage> {
  private readonly connection: RTCPeerConnection
  private readonly socket: Socket
  private readonly isHost: boolean
  private readonly onMessage: (message: TMessage) => void
  private readonly onStatus: (status: PeerStatus) => void
  private gameChannel: RTCDataChannel | null = null
  private controlChannel: RTCDataChannel | null = null
  private pendingCandidates: RTCIceCandidateInit[] = []
  private offerStarted = false
  private closed = false

  // A conexão é criada uma vez e configura os canais de dados conforme o papel do jogador.
  // O host abre os canais; o outro navegador os recebe pelo evento ondatachannel.
  private constructor(
    socket: Socket,
    isHost: boolean,
    onMessage: (message: TMessage) => void,
    onStatus: (status: PeerStatus) => void,
    iceServers: RTCIceServer[],
  ) {
    this.socket = socket
    this.isHost = isHost
    this.onMessage = onMessage
    this.onStatus = onStatus
    this.connection = new RTCPeerConnection({ iceServers })
    this.connection.onicecandidate = ({ candidate }) => {
      if (candidate) this.sendSignal({ candidate: candidate.toJSON() })
    }
    this.connection.onconnectionstatechange = () => {
      const state = this.connection.connectionState
      if (state === 'failed') this.onStatus('failed')
      else if (state === 'disconnected' || state === 'closed') this.onStatus('disconnected')
      else this.updateStatus()
    }
    this.connection.ondatachannel = ({ channel }) => this.attachChannel(channel)
    if (isHost) {
      this.attachChannel(
        this.connection.createDataChannel('game', { ordered: false, maxRetransmits: 0 }),
      )
      this.attachChannel(this.connection.createDataChannel('control'))
    }
  }

  get isConnected(): boolean {
    return this.gameChannel?.readyState === 'open' && this.controlChannel?.readyState === 'open'
  }

  // Busca a configuração ICE na API. Se falhar, mantém STUN público como alternativa básica.
  static async create<TMessage extends PeerMessage = PeerMessage>(
    socket: Socket,
    isHost: boolean,
    onMessage: (message: TMessage) => void,
    onStatus: (status: PeerStatus) => void,
  ): Promise<PeerSession<TMessage>> {
    let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }]
    try {
      const response = await apiRequest<{ iceServers: RTCIceServer[] }>('/multiplayer/ice-servers')
      if (response.iceServers.length) iceServers = response.iceServers
    } catch {
      // Public STUN remains available when the API configuration cannot be loaded.
    }
    return new PeerSession<TMessage>(socket, isHost, onMessage, onStatus, iceServers)
  }

  start(): void {
    if (!this.isHost || this.offerStarted || this.closed) return
    this.offerStarted = true
    void this.createOffer().catch(() => this.onStatus('failed'))
  }

  private attachChannel(channel: RTCDataChannel): void {
    if (channel.label === 'game') this.gameChannel = channel
    else if (channel.label === 'control') this.controlChannel = channel
    channel.onopen = () => this.updateStatus()
    channel.onclose = () => this.updateStatus()
    channel.onerror = () => this.onStatus('disconnected')
    channel.onmessage = (event) => {
      try {
        this.onMessage(JSON.parse(String(event.data)) as TMessage)
      } catch {
        // Ignore malformed peer packets.
      }
    }
  }

  private updateStatus(): void {
    this.onStatus(this.isConnected ? 'connected' : 'connecting')
  }

  private sendSignal(signal: PeerSignal): void {
    this.socket.emit('peer:signal', signal)
  }

  private async createOffer(): Promise<void> {
    const offer = await this.connection.createOffer()
    await this.connection.setLocalDescription(offer)
    this.sendSignal({ description: this.connection.localDescription?.toJSON() })
  }

  // Aplica ofertas/respostas SDP e candidatos ICE recebidos pelo Socket.IO durante a negociação.
  // Aplica SDP e candidatos ICE recebidos durante a negociação da conexão direta.
  async handleSignal(signal: PeerSignal): Promise<void> {
    if (this.closed) return
    if (signal.description) {
      await this.connection.setRemoteDescription(signal.description)
      await this.flushCandidates()
      if (signal.description.type === 'offer') {
        const answer = await this.connection.createAnswer()
        await this.connection.setLocalDescription(answer)
        this.sendSignal({ description: this.connection.localDescription?.toJSON() })
      }
    }
    if (signal.candidate) {
      if (this.connection.remoteDescription) await this.connection.addIceCandidate(signal.candidate)
      else this.pendingCandidates.push(signal.candidate)
    }
  }

  private async flushCandidates(): Promise<void> {
    const candidates = this.pendingCandidates.splice(0)
    for (const candidate of candidates) await this.connection.addIceCandidate(candidate)
  }

  // Mensagens frequentes de jogo usam canal não confiável para priorizar atualizações recentes.
  // Canal não confiável: prioriza atualizações recentes de jogo em vez de retransmitir pacotes antigos.
  sendGame(message: TMessage): void {
    if (this.gameChannel?.readyState !== 'open' || this.gameChannel.bufferedAmount > 128_000) return
    this.gameChannel.send(JSON.stringify(message))
  }

  // Eventos importantes usam canal confiável e ordenado, como o resultado final da partida.
  // Canal confiável e ordenado: reservado para eventos importantes, como o fim da partida.
  sendControl(message: TMessage): void {
    if (this.controlChannel?.readyState !== 'open') return
    this.controlChannel.send(JSON.stringify(message))
  }

  close(): void {
    this.closed = true
    this.gameChannel?.close()
    this.controlChannel?.close()
    this.connection.close()
    this.onStatus('disconnected')
  }
}
