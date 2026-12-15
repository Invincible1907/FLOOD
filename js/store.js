/**
 * Supabase Realtime Store
 * Targets tables: sos_requests, donations, users_auth
 * Connects directly via supabase.channel() when SUPABASE_URL & SUPABASE_ANON_KEY are configured.
 * Seamlessly supports cross-tab BroadcastChannel synchronization when keys remain placeholders.
 */
(function (global) {
  'use strict';

  const SESSION_KEY = 'floodrelief_auth_session';
  const MEM_KEYS = {
    SOS: 'floodrelief_rt_sos_requests',
    DONATIONS: 'floodrelief_rt_donations',
    USERS: 'floodrelief_rt_users_auth'
  };
  const CHANNEL_NAME = 'floodrelief_realtime_channel';
  const broadcast = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  let supabaseClient = null;

  function getClient() {
    if (!global.FloodConfig.isSupabaseConfigured()) return null;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') return null;
    if (!supabaseClient) {
      supabaseClient = global.supabase.createClient(
        global.FloodConfig.SUPABASE_URL,
        global.FloodConfig.SUPABASE_ANON_KEY
      );
    }
    return supabaseClient;
  }

  function generateUUID() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function readFallbackList(key) {
    try {
      const storage = key === MEM_KEYS.USERS ? global.sessionStorage : global.localStorage;
      const raw =
        (storage && storage.getItem(key)) ||
        (key !== MEM_KEYS.USERS && global.sessionStorage && global.sessionStorage.getItem(key));
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function writeFallbackList(key, list) {
    try {
      const storage = key === MEM_KEYS.USERS ? global.sessionStorage : global.localStorage;
      if (!storage) throw new Error('Browser storage is unavailable.');
      storage.setItem(key, JSON.stringify(list));
    } catch (error) {
      throw new Error(`Could not save data in this browser: ${error.message}`);
    }
  }

  function emitRealtimeFallback(table, eventType, record) {
    const payload = { table, eventType, new: record, old: null };
    if (broadcast) {
      broadcast.postMessage(payload);
    }
    global.dispatchEvent(new CustomEvent('floodrelief-rt-fallback', { detail: payload }));
  }

  async function hashPassword(password, salt) {
    const input = `${String(salt || '').trim()}::${String(password)}`;
    if (global.crypto && global.crypto.subtle && global.isSecureContext) {
      const data = new TextEncoder().encode(input);
      const digest = await global.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
  }

  function computeSeverity(needs) {
    const arr = Array.isArray(needs) ? needs : [];
    const hasCritical = arr.some((item) => item === 'Boat Rescue' || item === 'Medicine');
    return hasCritical ? 'Critical' : 'Urgent';
  }

  // -------------------- SOS Requests (sos_requests) --------------------

  async function listSOS() {
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('sos_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return readFallbackList(MEM_KEYS.SOS).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  }

  async function createSOS({ latitude, longitude, people_count, needs, message }) {
    const cleanNeeds = Array.isArray(needs) && needs.length > 0 ? needs : ['General Assistance'];
    const severity = computeSeverity(cleanNeeds);
    const payload = {
      latitude: Number(latitude),
      longitude: Number(longitude),
      people_count: Math.max(1, parseInt(people_count, 10) || 1),
      needs: cleanNeeds,
      message: (message || '').trim(),
      severity,
      status: 'Pending'
    };

    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('sos_requests')
        .insert([payload])
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const record = {
      id: generateUUID(),
      created_at: new Date().toISOString(),
      ...payload
    };
    const list = readFallbackList(MEM_KEYS.SOS);
    list.unshift(record);
    writeFallbackList(MEM_KEYS.SOS, list);
    emitRealtimeFallback('sos_requests', 'INSERT', record);
    return record;
  }

  async function updateSOSStatus(id, status) {
    const allowed = ['Pending', 'In Progress', 'Rescued'];
    if (!allowed.includes(status)) {
      throw new Error('Invalid status');
    }

    const client = getClient();
    if (client) {
      const { data: existing, error: fetchErr } = await client
        .from('sos_requests')
        .select('*')
        .eq('id', id)
        .single();
      if (fetchErr) throw fetchErr;

      const nextSeverity = status === 'Rescued' ? 'Resolved' : computeSeverity(existing.needs);
      const { data, error } = await client
        .from('sos_requests')
        .update({ status, severity: nextSeverity })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const list = readFallbackList(MEM_KEYS.SOS);
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error('SOS request not found');
    const nextSeverity = status === 'Rescued' ? 'Resolved' : computeSeverity(list[idx].needs);
    list[idx] = { ...list[idx], status, severity: nextSeverity };
    writeFallbackList(MEM_KEYS.SOS, list);
    emitRealtimeFallback('sos_requests', 'UPDATE', list[idx]);
    return list[idx];
  }

  // -------------------- Donations (donations) --------------------

  async function listDonations() {
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('donations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return readFallbackList(MEM_KEYS.DONATIONS).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  }

  async function createDonation(payload) {
    const recordPayload = {
      donor_name: (payload.donor_name || '').trim(),
      donor_type: payload.donor_type,
      target_ngo: (payload.target_ngo || '').trim(),
      item_type: payload.item_type,
      quantity: (payload.quantity || '').trim(),
      location: (payload.location || '').trim(),
      phone: (payload.phone || '').trim()
    };

    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('donations')
        .insert([recordPayload])
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const record = {
      id: generateUUID(),
      created_at: new Date().toISOString(),
      ...recordPayload
    };
    const list = readFallbackList(MEM_KEYS.DONATIONS);
    list.unshift(record);
    writeFallbackList(MEM_KEYS.DONATIONS, list);
    emitRealtimeFallback('donations', 'INSERT', record);
    return record;
  }

  // -------------------- Users Auth (users_auth) --------------------

  function normalizeMobile(mobile) {
    return String(mobile || '').replace(/\D/g, '').slice(-10);
  }

  async function getUserByMobile(mobileNo) {
    const clean = normalizeMobile(mobileNo);
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('users_auth')
        .select('*')
        .eq('mobile_no', clean)
        .maybeSingle();
      if (error) throw error;
      return data;
    }
    const users = readFallbackList(MEM_KEYS.USERS);
    return users.find((u) => u.mobile_no === clean) || null;
  }

  async function registerUser({ mobile_no, password, org_name, role }) {
    const cleanMobile = normalizeMobile(mobile_no);
    if (cleanMobile.length !== 10) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }
    const existing = await getUserByMobile(cleanMobile);
    if (existing) {
      throw new Error('An account with this mobile number already exists. Please log in.');
    }

    const password_hash = await hashPassword(password, cleanMobile);
    const payload = {
      mobile_no: cleanMobile,
      password_hash,
      org_name: (org_name || '').trim(),
      role: role || 'Volunteer',
      forgot_password_count: 0,
      face_verified: false
    };

    const client = getClient();
    let userRecord;
    if (client) {
      const { data, error } = await client
        .from('users_auth')
        .insert([payload])
        .select()
        .single();
      if (error) throw error;
      userRecord = data;
    } else {
      userRecord = {
        id: generateUUID(),
        created_at: new Date().toISOString(),
        ...payload
      };
      const users = readFallbackList(MEM_KEYS.USERS);
      users.push(userRecord);
      writeFallbackList(MEM_KEYS.USERS, users);
    }

    setSession(userRecord);
    return userRecord;
  }

  async function verifyCredentials(mobile_no, password) {
    const cleanMobile = normalizeMobile(mobile_no);
    const user = await getUserByMobile(cleanMobile);
    if (!user) return { ok: false, reason: 'invalid', user: null };

    const password_hash = await hashPassword(password, cleanMobile);
    if (user.password_hash !== password_hash) {
      return { ok: false, reason: 'invalid', user: null };
    }

    if (Number(user.forgot_password_count || 0) > 3 && !user.face_verified) {
      return { ok: false, reason: 'face_required', user };
    }

    setSession(user);
    return { ok: true, reason: 'authenticated', user };
  }

  async function incrementForgotCount(mobile_no) {
    const cleanMobile = normalizeMobile(mobile_no);
    const user = await getUserByMobile(cleanMobile);
    if (!user) {
      throw new Error('Mobile number not registered. Please register first.');
    }

    const nextCount = Number(user.forgot_password_count || 0) + 1;
    const nextFaceVerified = nextCount > 3 ? false : Boolean(user.face_verified);

    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('users_auth')
        .update({
          forgot_password_count: nextCount,
          face_verified: nextFaceVerified
        })
        .eq('mobile_no', cleanMobile)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const users = readFallbackList(MEM_KEYS.USERS);
    const idx = users.findIndex((u) => u.mobile_no === cleanMobile);
    if (idx === -1) throw new Error('User not found');
    users[idx] = {
      ...users[idx],
      forgot_password_count: nextCount,
      face_verified: nextFaceVerified
    };
    writeFallbackList(MEM_KEYS.USERS, users);
    return users[idx];
  }

  async function markFaceVerified(mobile_no) {
    const cleanMobile = normalizeMobile(mobile_no);
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('users_auth')
        .update({ face_verified: true })
        .eq('mobile_no', cleanMobile)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const users = readFallbackList(MEM_KEYS.USERS);
    const idx = users.findIndex((u) => u.mobile_no === cleanMobile);
    if (idx === -1) throw new Error('User not found');
    users[idx] = { ...users[idx], face_verified: true };
    writeFallbackList(MEM_KEYS.USERS, users);
    return users[idx];
  }

  async function updateUserPassword(mobile_no, newPassword) {
    const cleanMobile = normalizeMobile(mobile_no);
    const user = await getUserByMobile(cleanMobile);
    if (!user) throw new Error('Account not found');

    if (Number(user.forgot_password_count || 0) > 3 && !user.face_verified) {
      throw new Error('Face Scan Verification is required before resetting password.');
    }

    const password_hash = await hashPassword(newPassword, cleanMobile);
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('users_auth')
        .update({ password_hash })
        .eq('mobile_no', cleanMobile)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const users = readFallbackList(MEM_KEYS.USERS);
    const idx = users.findIndex((u) => u.mobile_no === cleanMobile);
    if (idx === -1) throw new Error('Account not found');
    users[idx] = { ...users[idx], password_hash };
    writeFallbackList(MEM_KEYS.USERS, users);
    return users[idx];
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      const safeSession = {
        id: user.id,
        mobile_no: user.mobile_no,
        org_name: user.org_name,
        role: user.role,
        face_verified: Boolean(user.face_verified),
        logged_in_at: new Date().toISOString()
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(safeSession));
    }
    global.dispatchEvent(new CustomEvent('floodrelief-session-changed'));
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  // -------------------- Supabase Realtime (supabase.channel) --------------------

  function subscribeTable(tableName, onChange) {
    const client = getClient();
    if (client) {
      const channel = client
        .channel(`${tableName}_realtime_${Date.now()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: tableName },
          (payload) => {
            onChange({
              table: tableName,
              eventType: payload.eventType,
              new: payload.new,
              old: payload.old
            });
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }

    const onBroadcast = (event) => {
      const data = event.data;
      if (data && data.table === tableName) {
        onChange(data);
      }
    };
    const onLocal = (event) => {
      const data = event.detail;
      if (data && data.table === tableName) {
        onChange(data);
      }
    };
    if (broadcast) broadcast.addEventListener('message', onBroadcast);
    global.addEventListener('floodrelief-rt-fallback', onLocal);

    return () => {
      if (broadcast) broadcast.removeEventListener('message', onBroadcast);
      global.removeEventListener('floodrelief-rt-fallback', onLocal);
    };
  }

  global.FloodStore = {
    getClient,
    computeSeverity,
    normalizeMobile,
    listSOS,
    createSOS,
    updateSOSStatus,
    listDonations,
    createDonation,
    getUserByMobile,
    registerUser,
    verifyCredentials,
    incrementForgotCount,
    markFaceVerified,
    updateUserPassword,
    getSession,
    setSession,
    subscribeTable
  };
})(window);
