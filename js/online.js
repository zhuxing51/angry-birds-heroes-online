/* 联机传输：浏览器同时连接数个公共 MQTT WSS 中继，无需用户自建或运行服务器。
 * 网页本体由 GitHub Pages 长期托管；房间消息只包含随机房间号、阵容和战局状态。
 * 公共中继不是私密聊天室：请只把邀请链接交给自己信任的对手。
 */
(function (root) {
  "use strict";
  const BROKERS = [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker-cn.emqx.io:8084/mqtt",
    "wss://mqtt.eclipseprojects.io/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://test.mosquitto.org:8081/mqtt"
  ];
  const PREFIX = "angry-birds-heroes/online/v1/";
  const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let session = 0;
  let clients = [];
  let room = "";
  let topic = "";
  let selfId = "";
  let status = "idle";
  let handlers = {};
  let wasOnline = false;
  let hadOnline = false;
  let messageSeq = 0;
  const seenMessages = new Set();

  function randomString(length) {
    const out = [];
    try {
      const buf = new Uint32Array(length);
      root.crypto.getRandomValues(buf);
      for (let i = 0; i < length; i += 1) out.push(ROOM_ALPHABET[buf[i] % ROOM_ALPHABET.length]);
    } catch (error) {
      for (let i = 0; i < length; i += 1) out.push(ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)]);
    }
    return out.join("");
  }

  function makeRoomCode() {
    return randomString(12);
  }

  function normalizeRoom(value) {
    if (!value) return "";
    let text = String(value).trim();
    try {
      if (/^https?:\/\//i.test(text) || text.includes("?")) {
        const parsed = new URL(text, root.location.href);
        text = parsed.searchParams.get("room") || "";
      }
    } catch (error) {
      return "";
    }
    return text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  }

  function validRoom(value) {
    return /^[A-Z0-9]{4,20}$/.test(value || "");
  }

  function roomFromUrl() {
    try {
      const value = normalizeRoom(new URL(root.location.href).searchParams.get("room") || "");
      return validRoom(value) ? value : "";
    } catch (error) {
      return "";
    }
  }

  function inviteUrl(roomId) {
    try {
      const url = new URL(root.location.href);
      url.search = "";
      url.hash = "";
      url.searchParams.set("room", roomId);
      return url.href;
    } catch (error) {
      return `?room=${encodeURIComponent(roomId)}`;
    }
  }

  function emitStatus() {
    const ready = clients.filter((entry) => entry.ready);
    if (handlers.onStatus) {
      try {
        handlers.onStatus({
          status,
          connected: ready.length > 0,
          room,
          broker: ready.map((entry) => entry.url).join(", "),
          selfId
        });
      } catch (error) {
        console.error("online status handler", error);
      }
    }
  }

  function endClient(entry) {
    if (!entry || !entry.client) return;
    const old = entry.client;
    entry.ready = false;
    entry.client = null;
    try { old.removeAllListeners(); } catch (error) { /* ignore */ }
    try { old.end(true); } catch (error) { /* ignore */ }
  }

  function endAllClients() {
    clients.forEach(endClient);
    clients = [];
    wasOnline = false;
  }

  function refreshStatus(mySession) {
    if (mySession !== session) return;
    const anyReady = clients.some((entry) => entry.ready);
    const previous = wasOnline;
    wasOnline = anyReady;
    if (anyReady) {
      status = "online";
      hadOnline = true;
    } else {
      status = hadOnline ? "reconnecting" : "connecting";
    }
    emitStatus();
    if (anyReady && !previous && handlers.onOpen) {
      try { handlers.onOpen(); } catch (error) { console.error("online open handler", error); }
    }
  }

  function createBrokerClient(url, index, mySession) {
    let current;
    try {
      current = root.mqtt.connect(url, {
        clientId: `${selfId}-${index}`,
        clean: true,
        reconnectPeriod: 4000,
        connectTimeout: 6500,
        keepalive: 25,
        protocolVersion: 4,
        resubscribe: true,
        will: {
          topic,
          payload: JSON.stringify({ type: "bye", from: selfId, will: true }),
          qos: 0,
          retain: false
        }
      });
    } catch (error) {
      return null;
    }
    const entry = { client: current, url, ready: false };
    current.on("connect", () => {
      if (mySession !== session) {
        try { current.end(true); } catch (error) { /* ignore */ }
        return;
      }
      current.subscribe(topic, { qos: 0 }, (error) => {
        if (error || mySession !== session) return;
        if (entry.client !== current) return;
        entry.ready = true;
        refreshStatus(mySession);
      });
    });
    current.on("message", (_receivedTopic, payload) => {
      if (mySession !== session) return;
      handlePayload(payload);
    });
    current.on("close", () => {
      if (mySession !== session) return;
      if (entry.ready) {
        entry.ready = false;
        refreshStatus(mySession);
      }
    });
    current.on("error", () => {
      /* mqtt.js will reconnect quietly; a broker being down is normal for a public relay. */
    });
    return entry;
  }

  function handlePayload(payload) {
    let message;
    try {
      message = JSON.parse(payload.toString());
    } catch (error) {
      return;
    }
    if (!message || typeof message !== "object" || message.from === selfId) return;
    if (message.mid) {
      if (seenMessages.has(message.mid)) return;
      seenMessages.add(message.mid);
      if (seenMessages.size > 600) {
        const first = seenMessages.values().next().value;
        seenMessages.delete(first);
      }
    }
    if (handlers.onMessage) {
      try { handlers.onMessage(message); } catch (error) { console.error("online message handler", error); }
    }
  }

  function connect(options) {
    const opts = options || {};
    const normalized = normalizeRoom(opts.room);
    if (!validRoom(normalized)) throw new Error("房间号格式不对，需要 4–20 位字母或数字。");
    leave();
    session += 1;
    const mySession = session;
    room = normalized;
    topic = PREFIX + room;
    selfId = "abh-" + randomString(18);
    handlers = { onOpen: opts.onOpen, onMessage: opts.onMessage, onStatus: opts.onStatus };
    status = "connecting";
    wasOnline = false;
    hadOnline = false;
    messageSeq = 0;
    seenMessages.clear();
    if (!root.mqtt || typeof root.mqtt.connect !== "function") {
      status = "error";
      emitStatus();
      return;
    }
    clients = BROKERS.map((url, index) => createBrokerClient(url, index, mySession)).filter(Boolean);
    if (!clients.length) {
      status = "error";
      emitStatus();
      return;
    }
    emitStatus();
  }

  function send(message) {
    if (!message) return false;
    messageSeq += 1;
    const payload = JSON.stringify(Object.assign({}, message, { from: selfId, mid: `${selfId}:${messageSeq}` }));
    let sent = false;
    clients.forEach((entry) => {
      if (!entry.client || !entry.ready) return;
      try {
        entry.client.publish(topic, payload, { qos: 0, retain: false });
        sent = true;
      } catch (error) { /* try the other brokers */ }
    });
    return sent;
  }

  function leave(options) {
    const notify = options && options.notify;
    if (notify) {
      try { send({ type: "bye" }); } catch (error) { /* ignore */ }
    }
    session += 1;
    endAllClients();
    handlers = {};
    status = "idle";
    room = "";
    topic = "";
    selfId = "";
    hadOnline = false;
    messageSeq = 0;
    seenMessages.clear();
  }

  root.HeroesOnline = {
    BROKERS,
    connect,
    send,
    leave,
    makeRoomCode,
    normalizeRoom,
    validRoom,
    roomFromUrl,
    inviteUrl,
    snapshot: () => {
      const ready = clients.filter((entry) => entry.ready);
      return {
        status,
        connected: ready.length > 0,
        room,
        broker: ready.map((entry) => entry.url).join(", "),
        selfId
      };
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
