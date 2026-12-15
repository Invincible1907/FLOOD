# FloodRelief Live — Emergency Rescue & Aid

A clean, modern, light-mode humanitarian **Flood Relief & Rescue Coordination Web Application** built with mobile-first HTML5, CSS3, Vanilla JS, Leaflet.js, and Supabase Realtime.

---

## Design & Layout (`index.html`)

- **Top Navigation Bar:** Crisp `#FFFFFF` sticky header featuring the **FloodRelief Live** emblem and **5-Language Instant Switcher** (English, Hindi, Kannada, Tamil, Malayalam).
- **Section 1 (Top): Victim One-Click SOS Card (No Login Required)**
  - Emerald green hero banner (`FLOOD RELIEF — SEND LOCATION TO NEAREST HELP`)
  - Left card: Auto-GPS capture (`navigator.geolocation`) with **Refresh GPS**, **People Stranded** `-` / `+` stepper, selectable need pills (**Boat Rescue**, **Medicine**, **Food**, **Water**), custom message field, automatic priority tagging (**Critical** Red, **Urgent** Orange, **Resolved** Green), and **SEND SOS NOW**.
  - Right card: Tap-to-call emergency helplines (`112`, NDRF `011-24363260`, `108`, `1077`, `100`, `101`) and priority guide.
- **Section 2 (Middle): Live Relief Dashboard & Interactive Map**
  - Clean underline tab bar (**Live SOS Feed** / **Active Rescue Map**) synchronized with Supabase Realtime (`supabase.channel()`) and Web Audio chime notifications.
  - Interactive Leaflet.js + OpenStreetMap map with Red, Orange, and Green pins and **Pending / In Progress / Rescued** status tracking.
- **Section 3 (Bottom): Donor Contribution Portal & Responder Registration**
  - Direct-to-victim or NGO supply pledge form (*Food Packets, Drinking Water, Clothes, Medicines, Temporary Shelter Spaces*) with a live relief supply feed.
  - NGO & Volunteer Registration (Mobile + OTP), Password Login, and Forgot Password tracking `forgot_password_count > 3` with Webcam Face Scan Verification (`navigator.mediaDevices.getUserMedia`).

---

## Supabase Setup

1. Run [`supabase_schema.sql`](./supabase_schema.sql) in your Supabase SQL Editor.
2. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in [`js/config.js`](./js/config.js).
3. Serve locally (`npx --yes serve . -l 8080`) and open `http://localhost:8080`.

**Emergency delivery:** Configure Supabase before relying on SOS alerts to reach responders. Without it, SOS requests and donations are saved only in the current browser and are not delivered to rescue teams or other devices. In an emergency, call `112` directly.
