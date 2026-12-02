/*=========================================================
   ZInfinityAuth.js — Universal Z-Auth Connector
   Author: Artworqq Kevin Suber Jr (Zetsumetsu Corp)
   Version: 1.0.3 — Oct 2025
=========================================================*/

(() => {
  const ZAUTH_ORIGIN = "https://djpressplay.github.io";
  const ZAUTH_PAGE = `${ZAUTH_ORIGIN}/Zetsu-Infinity-Auth/`;
  const ZAUTH_API_ORIGIN = "https://jtrdxlqtxjffzqtansqj.supabase.co/functions/v1";

  const ZInfinityAuth = {
    client_id: null,
    token: null,
    popup: null,
    callback: null,
    popupState: null,
    messageHandler: null,

    /*-----------------------------------
     *  INIT
     *-----------------------------------*/
    init({ client_id, callback }) {
      if (!client_id) throw new Error("ZInfinityAuth.init → client_id required");

      this.client_id = client_id;
      this.callback = callback || null;
      this.token = localStorage.getItem("zinfinity_token");

      // Accept only the current popup's response and verify its token server-side.
      if (this.messageHandler) window.removeEventListener("message", this.messageHandler);
      this.messageHandler = async (e) => {
        if (e.origin !== ZAUTH_ORIGIN || !e.data || !this.popup || e.source !== this.popup) return;
        const { type, token, client_id, state } = e.data;
        if (type !== "ZAUTH_SUCCESS" || typeof token !== "string" ||
            client_id !== this.client_id || !this.popupState || state !== this.popupState) return;
        const popup = this.popup;
        const expectedClient = this.client_id;
        this.popupState = null;
        const result = await this.verify(token);
        if (this.popup !== popup || this.client_id !== expectedClient) return;
        if (!result.verified || !result.user?.id) {
          if (typeof this.callback === "function")
            this.callback({ type: "ZAUTH_ERROR", error: result.error || "Session verification failed" });
          return;
        }
        this.token = token;
        localStorage.setItem("zinfinity_token", token);
        if (!popup.closed) popup.close();
        if (typeof this.callback === "function")
          this.callback({ type, token, user: result.user, expires_at: result.expires_at });
      };
      window.addEventListener("message", this.messageHandler);

      // 🔹 Auto-verify existing session
      if (this.token) {
        const savedToken = this.token;
        this.verify(savedToken).then((res) => {
          if (this.token !== savedToken) return;
          if (res.verified && typeof this.callback === "function") {
            this.callback({ type: "ZAUTH_VERIFIED", ...res });
          } else if (!res.verified && !res.error) {
            this.token = null;
            localStorage.removeItem("zinfinity_token");
          }
        });
      }

      console.log(`[ZInfinityAuth] Initialized → ${client_id}`);
    },

    /*-----------------------------------
     *  OPEN AUTH POPUP
     *-----------------------------------*/
    open() {
      const w = 420,
        h = 640;
      const y = window.outerHeight / 2 + window.screenY - h / 2;
      const x = window.outerWidth / 2 + window.screenX - w / 2;

      this.popupState = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
      const params = new URLSearchParams({
        mode: "popup", client: this.client_id, origin: window.location.origin, state: this.popupState
      });
      const url = `${ZAUTH_PAGE}?${params}`;

      this.popup = window.open(
        url,
        "ZInfinityAuth",
        `width=${w},height=${h},left=${x},top=${y},resizable=no,menubar=no,toolbar=no,location=no,status=no`
      );

      if (!this.popup) {
        this.popupState = null;
        console.warn("⚠️ Popup blocked by browser.");
        return false;
      }
      return true;
    },

    /*-----------------------------------
     *  VERIFY EXISTING TOKEN
     *-----------------------------------*/
    async verify(token = this.token) {
      if (!token) return { verified: false };

      try {
        const res = await fetch(`${ZAUTH_API_ORIGIN}/verify`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-cache",
          },
          body: JSON.stringify({
            token,
            client_id: this.client_id,
          }),
          mode: "cors",
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        console.error("[ZInfinityAuth] verify() failed →", err);
        return { verified: false, error: err.message };
      }
    },

    /*-----------------------------------
     *  SEND LOG / WEBHOOK
     *-----------------------------------*/
    async log(action, data = {}) {
      if (!this.token) return { error: "No token available" };

      try {
        const res = await fetch(`${ZAUTH_API_ORIGIN}/log`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-cache",
          },
          body: JSON.stringify({
            token: this.token,
            client_id: this.client_id,
            action,
            data,
            time: new Date().toISOString(),
          }),
          mode: "cors",
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        console.error("[ZInfinityAuth] log() error →", err);
        return { error: err.message };
      }
    },

    /*-----------------------------------
     *  LOGOUT / CLEAR SESSION
     *-----------------------------------*/
    logout() {
      this.popupState = null;
      if (this.popup && !this.popup.closed) this.popup.close();
      this.popup = null;
      this.token = null;
      localStorage.removeItem("zinfinity_token");
      console.log("[ZInfinityAuth] Session cleared.");
    },
  };

  // ✅ Export to window (safe attach)
  if (!window.ZInfinityAuth) {
    Object.defineProperty(window, "ZInfinityAuth", {
      value: ZInfinityAuth,
      writable: false,
    });
  }
})();
