import type { Place } from './globe';

/*
  One day of BreachScope's own snapshot, by city: 105 addresses in 18 cities, 100
  from SANS DShield and 5 from Feodo Tracker, placed with DB-IP. The addresses
  themselves are left out. How to take a newer day, and how the pictures and the
  film were made, is in portfolio-reference/breachscope-page.
*/
export const DAY = '29 December 2026';

const CITIES: [city: string, country: string, lat: number, lng: number, scanning: number, botnet: number][] = [
  ['Santa Clara', 'United States', 37.38, -121.98, 22, 0],
  ['Ann Arbor', 'United States', 42.28, -83.75, 16, 0],
  ['Frankfurt am Main', 'Germany', 50.10, 8.63, 16, 0],
  ['Los Angeles', 'United States', 34.05, -118.24, 9, 0],
  ['San Diego', 'United States', 32.83, -117.13, 8, 0],
  ['Fremont', 'United States', 37.49, -121.93, 7, 0],
  ['Las Vegas', 'United States', 36.28, -115.27, 7, 0],
  ['Hanover', 'United States', 40.82, -74.45, 5, 0],
  ['Amsterdam', 'The Netherlands', 52.37, 4.90, 4, 0],
  ['Pflugerville', 'United States', 30.45, -97.58, 2, 0],
  ['Ashburn', 'United States', 39.04, -77.49, 0, 2],
  ['Sofia', 'Bulgaria', 42.70, 23.32, 1, 0],
  ['Moscow', 'Russia', 55.77, 37.53, 1, 0],
  ['Dallas', 'United States', 32.81, -96.86, 1, 0],
  ['Nanjing', 'China', 32.06, 118.76, 1, 0],
  ['Secaucus', 'United States', 40.78, -74.07, 0, 1],
  ['Osaka', 'Japan', 34.71, 135.49, 0, 1],
  ['Y Felinheli', 'United Kingdom', 53.19, -4.20, 0, 1],];

export const REPORTS: (Place & { city: string; country: string })[] = CITIES.map(([city, country, lat, lng, scanning, botnet]) => ({ city, country, lat, lng, count: scanning + botnet, kind: botnet ? 'bot' : 'scan' }));

export interface Country { name: string; count: number; /** Places in REPORTS, the busiest first. */ places: number[] }
export const COUNTRIES: Country[] = [...new Set(REPORTS.map(r => r.country))].map(name => {
  const places = REPORTS.flatMap((r, i) => (r.country === name ? [i] : []));
  return { name, places, count: places.reduce((sum, i) => sum + REPORTS[i].count, 0) };
}).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

const sum = (kind: Place['kind']) => REPORTS.filter(r => r.kind === kind).reduce((n, r) => n + r.count, 0);
export const SCANNING = sum('scan'), BOTNETS = sum('bot');

/** The feeds the project can read, and whether the live site was reading each on that day. */
export const FEEDS: { name: string; url: string; adds: string; licence: string; on: boolean }[] = [
  { name: 'SANS DShield', url: 'https://isc.sans.edu', adds: 'Addresses scanning the internet', licence: 'CC BY-NC-SA 4.0', on: true },
  { name: 'Feodo Tracker', url: 'https://feodotracker.abuse.ch', adds: 'Botnet control servers', licence: 'CC0', on: true },
  { name: 'CISA KEV', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog', adds: 'Vulnerabilities being exploited', licence: 'CC0', on: true },
  { name: 'Have I Been Pwned', url: 'https://haveibeenpwned.com/PwnedWebsites', adds: 'Disclosed breaches', licence: 'CC BY 4.0', on: true },
  { name: 'ThreatFox', url: 'https://threatfox.abuse.ch', adds: 'Malware indicators', licence: 'CC0', on: false },
  { name: 'URLhaus', url: 'https://urlhaus.abuse.ch', adds: 'Addresses that host malware', licence: 'CC0', on: false },
  { name: 'Cloudflare Radar', url: 'https://radar.cloudflare.com', adds: 'Attack traffic between countries', licence: 'CC BY-NC 4.0', on: false },
];
