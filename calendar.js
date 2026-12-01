// "Add to calendar": builds a standard .ics file in the browser and downloads it.
// Works with Google Calendar, Apple Calendar and Outlook. Nothing is sent anywhere.
import { parseDate } from './format.js';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

export function downloadCalendarEvent(g) {
  const start = parseDate(g.date);
  const [h, m] = String(g.time || '18:00').split(':').map(Number);
  start.setHours(h || 0, m || 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000); // assume 2 hours
  const link = `${window.location.origin}${window.location.pathname}#/g/${g.id}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClearPlate//Prototype//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${g.id}@clearplate`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, // local time of the person adding it
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(g.name)}`,
    `LOCATION:${esc(g.location)}`,
    `DESCRIPTION:${esc(`${g.description ? g.description + '\n\n' : ''}Open in ClearPlate: ${link}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${g.name.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'gathering'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
