export type ScheduleOverrideMode = 'schedule' | 'always_open' | 'always_closed';

export interface WorkshopScheduleConfig {
  startTime: string; // HH:mm 24-hour local format, e.g. "15:00"
  endTime: string;   // HH:mm 24-hour local format, e.g. "21:00"
  overrideMode: ScheduleOverrideMode;
}

export const DEFAULT_SCHEDULE_CONFIG: WorkshopScheduleConfig = {
  startTime: '15:00',
  endTime: '21:00',
  overrideMode: 'schedule',
};

export const STORAGE_KEYS = {
  MESSAGES: 'npdm_chat_history_v1',
  LAST_ACTIVITY: 'npdm_last_activity_v1',
  SCHEDULE: 'npdm_schedule_v1',
  FAMILY_DOSSIER: 'npdm_family_dossier_v1',
  API_KEY: 'npdm_workshop_api_key_v1',
  LAST_FRESH_GREETING: 'npdm_last_fresh_greeting_v1',
  LAST_RETURN_GREETING: 'npdm_last_return_greeting_v1',
  LAST_OOO_MESSAGE: 'npdm_last_ooo_message_v1',
} as const;

export const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes (600,000 ms) of inactivity

export const FRESH_CHIME_GREETINGS = [
  'Ho, ho, ho! My North Pole message screen just chimed! Who is texting me today?',
  'Jingle bells! My desk terminal just lit up with a message request! Who am I texting with right now?',
  'Ho, ho, ho! Good timing—I just stepped back to my workshop desk and heard my message chime! Who is sending a note today?',
  'Merry Christmas! The little brass bell on my North Pole computer just rang! Tell Santa who is texting me today!',
  'Ho, ho, ho! I just spotted a glowing message alert pop up on my North Pole screen! Which special kiddo is typing right now?',
  'Well, jingle my sleigh bells! My workshop screen just chimed with a new connection! Who am I chatting with today?',
];

export const RETURNING_CHIME_GREETINGS = [
  "Ho, ho, ho! My North Pole message screen just chimed again! I still have our earlier chat right here on my desk—who is back to text with Santa right now?",
  "Jingle bells! My desk terminal just lit back up! It's so wonderful to pick up where we left off—remind me who is texting me right now?",
  "Ho, ho, ho! Good timing—I just heard my message chime and pulled up our saved chat! Which of my favorite kids is typing to me right now?",
  "Merry Christmas! My workshop computer just rang again, and I see all our past notes right here! Who is hopping back on to text with Santa?",
  "Ho, ho, ho! Look at that, our chat line lit up again! I love picking back up right where we left off—tell Santa who is texting right now!",
  "Well, jingle bells! My North Pole screen just chimed with a new check-in! I've got our conversation open on my desk—who is texting me right now?",
];

export const OUT_OF_OFFICE_MESSAGES = [
  'Automated Workshop Reply: Ho, ho, ho! Santa is currently out in the stables feeding the reindeer and checking the sleigh harnesses! Try texting back later when he returns to his desk.',
  'Automated Workshop Reply: Santa is away from his desk inspecting toy production with the elves right now! Check back later please.',
  'Automated Workshop Reply: Ho, ho, ho! Santa stepped out to test-fly the sleigh navigation bells before Christmas Eve! Please text again during workshop desk hours.',
  "Automated Workshop Reply: Santa's North Pole terminal is taking a snowy break while Santa helps Mrs. Claus organize ribbons in the main hall! Try texting back a little later.",
  "Automated Workshop Reply: Ho, ho, ho! Santa is out checking the rooftop weather maps and polishing sleigh runners! Please send your message again when he's back at his desk.",
  'Automated Workshop Reply: Santa is currently in a busy workshop meeting with the head toy-makers! Please check back again when he returns to his computer.',
];

function parseMinutes(hhmm: string, fallbackMinutes: number): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return fallbackMinutes;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallbackMinutes;
  }
  return h * 60 + m;
}

export function isSantaWithinAvailableHours(
  config: WorkshopScheduleConfig,
  now: Date = new Date(),
): boolean {
  if (config.overrideMode === 'always_open') return true;
  if (config.overrideMode === 'always_closed') return false;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = parseMinutes(config.startTime, 15 * 60);
  const endMinutes = parseMinutes(config.endTime, 21 * 60);

  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  // Handles schedules that cross midnight
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function formatTime24To12(hhmm: string): string {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return hhmm;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const minStr = String(m).padStart(2, '0');
  return `${hour12}:${minStr} ${period}`;
}

export function pickRotatedMessage(options: string[], lastIndexKey: string): string {
  if (options.length === 0) return '';
  if (options.length === 1) return options[0];

  let lastIndex = -1;
  try {
    const raw = window.localStorage.getItem(lastIndexKey);
    if (raw !== null) {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed)) lastIndex = parsed;
    }
  } catch {
    // Ignore storage read issues
  }

  const candidateIndices = options
    .map((_, idx) => idx)
    .filter((idx) => idx !== lastIndex);
  const chosenIndex =
    candidateIndices[Math.floor(Math.random() * candidateIndices.length)] ?? 0;

  try {
    window.localStorage.setItem(lastIndexKey, String(chosenIndex));
  } catch {
    // Ignore storage write issues
  }

  return options[chosenIndex];
}
