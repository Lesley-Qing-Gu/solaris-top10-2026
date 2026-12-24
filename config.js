export const YEAR = 2026;

// 中国时间 12 月 28 日 24:00 截止。改这里的同时，也要改 Firestore 规则里的时间。
export const DEADLINE = '2026-12-29T00:00:00+08:00';

// TMDB → Settings → API → "API Key"（v3）。也可以填 v4 的 Read Access Token。
export const TMDB_KEY = '37bb67a51dfcb8d3896254a357dc4765';

// 你的 Shipmas Firebase 项目。换项目时替换这一段即可。
export const firebaseConfig = {
  apiKey: 'AIzaSyDvvm5VPSzlE7sbc_adZ9sPb8ouG0pXIww',
  authDomain: 'shipmas.firebaseapp.com',
  projectId: 'shipmas',
  appId: '1:851305769437:web:f5f9a89abfe427fadfee34',
};
