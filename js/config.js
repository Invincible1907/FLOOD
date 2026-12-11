/**
 * FloodRelief Live — Emergency Rescue & Aid Configuration
 * Replace SUPABASE_URL and SUPABASE_ANON_KEY with your live Supabase project credentials.
 */
(function (global) {
  'use strict';

  const SUPABASE_URL = 'YOUR_SUPABASE_URL';
  const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

  function isSupabaseConfigured() {
    return (
      Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) &&
      !SUPABASE_URL.includes('YOUR_SUPABASE_URL') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY') &&
      SUPABASE_URL.startsWith('http')
    );
  }

  const APP_CONSTANTS = {
    DEFAULT_COORDS: { lat: 12.9716, lng: 77.5946 },
    HELPLINES: [
      { key: 'helplineNational', number: '112' },
      { key: 'helplineNDRF', number: '011-24363260' },
      { key: 'helplineAmbulance', number: '108' },
      { key: 'helplineDisaster', number: '1077' },
      { key: 'helplinePolice', number: '100' },
      { key: 'helplineFire', number: '101' }
    ],
    VERIFIED_NGOS: [
      'Rapid Relief Foundation',
      'Indian Red Cross Society — Flood Unit',
      'National Disaster Volunteer Corps',
      'Regional Community Aid Network',
      'Humanitarian Medical Response Team'
    ]
  };

  global.FloodConfig = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    isSupabaseConfigured,
    APP_CONSTANTS
  };
})(window);
