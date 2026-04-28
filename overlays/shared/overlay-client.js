/**
 * Shared WebSocket client for all RL Broadcast Suite overlays.
 * Include this script in every overlay HTML page.
 *
 * Usage:
 *   const client = new OverlayClient();
 *   client.on('STATE_UPDATE', (state) => { ... });
 *   client.on('connected', () => { ... });
 */

class OverlayClient extends EventTarget {
  constructor(wsUrl) {
    super();
    this._url = wsUrl || this._resolveUrl();
    this._ws = null;
    this._reconnectDelay = 1000;
    this._maxReconnectDelay = 30000;
    this.state = null;
    this._connect();
  }

  _resolveUrl() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${location.host}/ws`;
  }

  _connect() {
    this._ws = new WebSocket(this._url);

    this._ws.addEventListener('open', () => {
      console.log('[OverlayClient] Connected');
      this._reconnectDelay = 1000;
      this.dispatchEvent(new Event('connected'));
    });

    this._ws.addEventListener('message', (event) => {
      try {
        const { type, payload } = JSON.parse(event.data);
        if (type === 'FULL_STATE' || type === 'STATE_UPDATE') {
          this.state = payload;
        }
        this.dispatchEvent(new CustomEvent(type, { detail: payload }));
        this.dispatchEvent(new CustomEvent('message', { detail: { type, payload } }));
      } catch (_) {}
    });

    this._ws.addEventListener('close', () => {
      console.warn('[OverlayClient] Disconnected — reconnecting in', this._reconnectDelay, 'ms');
      this.dispatchEvent(new Event('disconnected'));
      setTimeout(() => this._connect(), this._reconnectDelay);
      this._reconnectDelay = Math.min(this._reconnectDelay * 2, this._maxReconnectDelay);
    });

    this._ws.addEventListener('error', () => {
      this._ws.close();
    });

    // Keepalive ping
    setInterval(() => {
      if (this._ws.readyState === WebSocket.OPEN) {
        this._ws.send(JSON.stringify({ type: 'PING' }));
      }
    }, 20000);
  }

  on(eventType, handler) {
    this.addEventListener(eventType, (e) => handler(e.detail ?? e));
    return this;
  }

  send(type, payload = {}) {
    if (this._ws?.readyState === WebSocket.OPEN) {
      this._ws.send(JSON.stringify({ type, payload }));
    }
  }
}

// Helpers used across overlays
function el(id) { return document.getElementById(id); }

function setTextSafe(id, text) {
  const node = el(id);
  if (node) node.textContent = text ?? '';
}

function setAttrSafe(id, attr, value) {
  const node = el(id);
  if (node) node.setAttribute(attr, value ?? '');
}

function setStyleSafe(id, prop, value) {
  const node = el(id);
  if (node) node.style[prop] = value ?? '';
}

function setImgSafe(id, src, fallback = '') {
  const node = el(id);
  if (!node) return;
  if (src) {
    node.src = src;
    node.style.display = '';
  } else if (fallback) {
    node.src = fallback;
    node.style.display = '';
  } else {
    node.style.display = 'none';
  }
}

function toggleClass(id, className, condition) {
  const node = el(id);
  if (node) node.classList.toggle(className, condition);
}

function animateIn(id, animationClass = 'animate-in') {
  const node = el(id);
  if (!node) return;
  node.classList.remove(animationClass);
  void node.offsetWidth;
  node.classList.add(animationClass);
}

window.OverlayClient = OverlayClient;
window.overlayHelpers = { el, setTextSafe, setAttrSafe, setStyleSafe, setImgSafe, toggleClass, animateIn };
