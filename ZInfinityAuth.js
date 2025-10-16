/*=========================================================
   ZInfinityAuth.js — Universal Z-Auth Connector
   Author: Artworqq Kevin Suber Jr (Zetsumetsu Corp)
=========================================================*/

(() => {
  const ZAUTH_ORIGIN = "https://zetsuinfinityauth.netlify.app";

  const ZInfinityAuth = {
    client_id: null,
    token: null,
    popup: null,
    callback: null,

    /*-----------------------------------
     *  INIT
     *-----------------------------------*/
    init({ client_id, callback }) {
      this.client_id = client_id;
      this.callback = callback;
      this.token = localStorage.getItem("zinfinity_token") || null;

      // Message listener for popup return
      window.addEventListener("message", (e) => {
        if (e.origin !== ZAUTH_ORIGIN) return;
        const data = e.data || {};
        if (data.type === "ZAUTH_SUCCESS") {
          this.token = data.token;
          localStorage.setItem("zinfinity_token", data.token);
          if (typeof this.callback === "function") this.callback(data);
          if (this.popup && !this.popup.closed) this.popup.close();
        }
      });

      // Auto-verify if a token exists
      if (this.token) this.verify().then(res => {
        if (res.verified && typeof this.callback === "function")
          this.callback({ type: "ZAUTH_VERIFIED", ...res });
      });

      console.log(`ZInfinityAuth initialized → ${client_id}`);
    },

    /*-----------------------------------
     *  OPEN AUTH POPUP
     *-----------------------------------*/
    open() {
      const w = 420, h = 640;
      const y = window.outerHeight / 2 + window.screenY - (h / 2);
      const x = window.outerWidth / 2 + window.screenX - (w / 2);
      const url = `${ZAUTH_ORIGIN}/ZIAuth.html?mode=popup&client=${this.client_id}`;
      this.popup = window.open(
        url,
        "ZInfinityAuth",
        `width=${w},height=${h},left=${x},top=${y},resizable=no,menubar=no,toolbar=no,location=no,status=no`
      );
    },

    /*-----------------------------------
     *  VERIFY EXISTING TOKEN
     *-----------------------------------*/
    async verify() {
      if (!this.token) return { verified: false };
      try {
        const res = await fetch(`${ZAUTH_ORIGIN}/.netlify/functions/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: this.token, client_id: this.client_id }),
        });
        return await res.json();
      } catch (err) {
        console.error("ZInfinityAuth verify error:", err);
        return { verified: false };
      }
    },

    /*-----------------------------------
     *  SEND LOG / WEBHOOK
     *-----------------------------------*/
    async log(action, data = {}) {
      if (!this.token) return { error: "No token" };
      try {
        const res = await fetch(`${ZAUTH_ORIGIN}/.netlify/functions/log`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: this.token,
            client_id: this.client_id,
            action,
            data,
            time: new Date().toISOString(),
          }),
        });
        return await res.json();
      } catch (err) {
        console.error("ZInfinityAuth log error:", err);
        return { error: err.message };
      }
    },

    /*-----------------------------------
     *  LOGOUT / CLEAR
     *-----------------------------------*/
    logout() {
      this.token = null;
      localStorage.removeItem("zinfinity_token");
      console.log("ZInfinityAuth session cleared.");
    },
  };

  // Global exposure
  window.ZInfinityAuth = ZInfinityAuth;
})();

