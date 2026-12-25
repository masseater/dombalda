export interface Wiring {
  wires: RTCPeerConnection[];
  made: number;
  found: number;
  joined: number;
  arrivals: number[];
}

export function record(): void {
  const wiring: Wiring = { wires: [], made: 0, found: 0, joined: 0, arrivals: [] };
  const Plain = RTCPeerConnection;

  class Recorded extends Plain {
    constructor(how?: RTCConfiguration) {
      super(how);
      wiring.wires.push(this);
      wiring.made ||= performance.now();
      this.addEventListener("connectionstatechange", () => {
        if (this.connectionState === "connected") wiring.joined ||= performance.now();
      });
    }

    override async setRemoteDescription(told: RTCSessionDescriptionInit): Promise<void> {
      wiring.found ||= performance.now();
      await super.setRemoteDescription(told);
    }

    override createDataChannel(name: string, how?: RTCDataChannelInit): RTCDataChannel {
      const channel = super.createDataChannel(name, how);
      if (name === "fast")
        channel.addEventListener("message", () => wiring.arrivals.push(performance.now()));
      return channel;
    }
  }

  Object.assign(window, { wiring, RTCPeerConnection: Recorded });
}
