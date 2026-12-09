import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Send, AlertCircle, Gift, RefreshCw, Radio, Check } from 'lucide-react';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import santaPortraitImg from './assets/images/santa_workshop_portrait_1796789020445.jpg';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { NorthPolePostmark } from './components/NorthPolePostmark';
import { WorkshopHoursModal } from './components/WorkshopHoursModal';
import {
  DEFAULT_FAMILY_DOSSIER,
  buildSantaSystemInstruction,
} from './utils/santaInstructions';
import {
  DEFAULT_SCHEDULE_CONFIG,
  FRESH_CHIME_GREETINGS,
  IDLE_TIMEOUT_MS,
  OUT_OF_OFFICE_MESSAGES,
  RETURNING_CHIME_GREETINGS,
  STORAGE_KEYS,
  isSantaWithinAvailableHours,
  pickRotatedMessage,
  type WorkshopScheduleConfig,
} from './utils/santaSchedule';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

type ConnectionPhase = 'idle' | 'connecting' | 'connected_banner' | 'ready';

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.MESSAGES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatMessage =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ChatMessage).id === 'string' &&
        ((item as ChatMessage).role === 'user' || (item as ChatMessage).role === 'model') &&
        typeof (item as ChatMessage).text === 'string' &&
        typeof (item as ChatMessage).timestamp === 'string',
    );
  } catch {
    return [];
  }
}

function loadSavedSchedule(): WorkshopScheduleConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SCHEDULE);
    if (!raw) return DEFAULT_SCHEDULE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WorkshopScheduleConfig>;
    return {
      startTime: typeof parsed.startTime === 'string' ? parsed.startTime : '15:00',
      endTime: typeof parsed.endTime === 'string' ? parsed.endTime : '21:00',
      overrideMode:
        parsed.overrideMode === 'always_open' ||
        parsed.overrideMode === 'always_closed' ||
        parsed.overrideMode === 'schedule'
          ? parsed.overrideMode
          : 'schedule',
    };
  } catch {
    return DEFAULT_SCHEDULE_CONFIG;
  }
}

function loadSavedFamilyDossier(): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FAMILY_DOSSIER);
    return raw !== null ? raw : DEFAULT_FAMILY_DOSSIER;
  } catch {
    return DEFAULT_FAMILY_DOSSIER;
  }
}

function loadSavedApiKey(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.API_KEY) ?? '';
  } catch {
    return '';
  }
}

async function generateStandaloneReply(
  apiKey: string,
  apiMessages: Array<{ role: 'user' | 'model'; text: string }>,
  familyDossier: string,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const firstUserIdx = apiMessages.findIndex((m) => m.role === 'user');
  const trimmedHistory = firstUserIdx === -1 ? apiMessages : apiMessages.slice(firstUserIdx);
  const contents = trimmedHistory.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction: buildSantaSystemInstruction(familyDossier),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Santa could not hear the workshop bell just now.');
  }
  return reply;
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [scheduleConfig, setScheduleConfig] = useState<WorkshopScheduleConfig>(() =>
    loadSavedSchedule(),
  );
  const [familyDossier, setFamilyDossier] = useState<string>(() => loadSavedFamilyDossier());
  const [workshopApiKey, setWorkshopApiKey] = useState<string>(() => loadSavedApiKey());
  const [connectionPhase, setConnectionPhase] = useState<ConnectionPhase>('idle');
  const [lastActivityAt, setLastActivityAt] = useState<number>(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.LAST_ACTIVITY);
      const parsed = stored ? Number(stored) : NaN;
      return !Number.isNaN(parsed) ? parsed : Date.now();
    } catch {
      return Date.now();
    }
  });
  const [nowTick, setNowTick] = useState(() => new Date());

  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [isHoursModalOpen, setIsHoursModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const connectTimersRef = useRef<number[]>([]);

  const isSantaAvailable = isSantaWithinAvailableHours(scheduleConfig, nowTick);

  // Persist messages in localStorage whenever they change
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messages));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages]);

  // Persist schedule settings
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(scheduleConfig));
    } catch {
      // Ignore storage quota issues
    }
  }, [scheduleConfig]);

  // Persist family dossier
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.FAMILY_DOSSIER, familyDossier);
    } catch {
      // Ignore storage quota issues
    }
  }, [familyDossier]);

  // Persist optional standalone Workshop Connection Key
  useEffect(() => {
    try {
      if (workshopApiKey.trim()) {
        window.localStorage.setItem(STORAGE_KEYS.API_KEY, workshopApiKey.trim());
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.API_KEY);
      }
    } catch {
      // Ignore storage issues
    }
  }, [workshopApiKey]);

  // Persist last activity timestamp
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.LAST_ACTIVITY, String(lastActivityAt));
    } catch {
      // Ignore storage issues
    }
  }, [lastActivityAt]);

  // Scroll to bottom when new messages arrive or input opens
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, connectionPhase]);

  // Idle timeout (10 minutes since last message/activity) & clock refresh
  useEffect(() => {
    const checkIdleAndClock = () => {
      const now = Date.now();
      setNowTick(new Date(now));
      if (connectionPhase === 'ready' && now - lastActivityAt >= IDLE_TIMEOUT_MS) {
        setConnectionPhase('idle');
      }
    };

    const intervalId = window.setInterval(checkIdleAndClock, 15000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkIdleAndClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [connectionPhase, lastActivityAt]);

  // Clean up any pending connect timers on unmount
  useEffect(() => {
    return () => {
      for (const timerId of connectTimersRef.current) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const recordActivity = () => {
    setLastActivityAt(Date.now());
  };

  const handleConnectToChat = () => {
    if (connectionPhase !== 'idle') return;

    setErrorText(null);
    setConnectionPhase('connecting');

    const t1 = window.setTimeout(() => {
      const currentNow = new Date();
      setNowTick(currentNow);
      const availableNow = isSantaWithinAvailableHours(scheduleConfig, currentNow);

      if (!availableNow) {
        // Outside available hours: post automated out-of-office reply and immediately reset back to Connect button
        setMessages((prev) => {
          const oooText = pickRotatedMessage(OUT_OF_OFFICE_MESSAGES, STORAGE_KEYS.LAST_OOO_MESSAGE);
          const oooMsg: ChatMessage = {
            id: `santa-${Date.now()}`,
            role: 'model',
            text: oooText,
            timestamp: formatTime(currentNow),
          };
          return [...prev, oooMsg];
        });
        recordActivity();
        setConnectionPhase('idle');
        return;
      }

      setConnectionPhase('connected_banner');

      const t2 = window.setTimeout(() => {
        const readyNow = new Date();
        setNowTick(readyNow);

        setMessages((prev) => {
          const replyText =
            prev.length > 0
              ? pickRotatedMessage(RETURNING_CHIME_GREETINGS, STORAGE_KEYS.LAST_RETURN_GREETING)
              : pickRotatedMessage(FRESH_CHIME_GREETINGS, STORAGE_KEYS.LAST_FRESH_GREETING);

          const santaChimeMsg: ChatMessage = {
            id: `santa-${Date.now()}`,
            role: 'model',
            text: replyText,
            timestamp: formatTime(readyNow),
          };
          return [...prev, santaChimeMsg];
        });

        recordActivity();
        setConnectionPhase('ready');

        window.setTimeout(() => {
          textareaRef.current?.focus();
        }, 60);
      }, 1000);

      connectTimersRef.current.push(t2);
    }, 1500);

    connectTimersRef.current.push(t1);
  };

  const sendMessageToSanta = async (rawText: string, baseMessages?: ChatMessage[]) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    setErrorText(null);
    recordActivity();

    const currentNow = new Date();
    setNowTick(currentNow);
    const availableNow = isSantaWithinAvailableHours(scheduleConfig, currentNow);

    const historySource = baseMessages ?? messages;
    const userMsg: ChatMessage = {
      id: `kid-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: formatTime(currentNow),
    };

    const nextHistory = [...historySource, userMsg];
    setMessages(nextHistory);
    if (!baseMessages) {
      setDraft('');
    }

    // Outside Santa's available hours: do NOT call Gemini; post automated out-of-office reply & reset button
    if (!availableNow) {
      setIsSending(true);
      window.setTimeout(() => {
        const oooText = pickRotatedMessage(OUT_OF_OFFICE_MESSAGES, STORAGE_KEYS.LAST_OOO_MESSAGE);
        const oooMsg: ChatMessage = {
          id: `santa-${Date.now()}`,
          role: 'model',
          text: oooText,
          timestamp: formatTime(new Date()),
        };
        setMessages((prev) => [...prev, oooMsg]);
        recordActivity();
        setIsSending(false);
        setConnectionPhase('idle');
      }, 450);
      return;
    }

    setIsSending(true);

    try {
      const apiMessages = nextHistory.map((m) => ({
        role: m.role,
        text: m.text,
      }));

      // Check localStorage for saved standalone Workshop Connection Key & Family Knowledge Bank first
      const savedLocalKey = loadSavedApiKey().trim() || workshopApiKey.trim();
      const currentDossier = loadSavedFamilyDossier();
      let replyText = '';

      if (savedLocalKey) {
        replyText = await generateStandaloneReply(savedLocalKey, apiMessages, currentDossier);
      } else {
        // Fall back to server proxy route (uses process.env.GEMINI_API_KEY)
        const res = await fetch('./api/santa/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: apiMessages, familyDossier: currentDossier }),
        });

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(
            'No Workshop Connection Key is configured for standalone hosting. A parent can triple-click the top-left North Pole crest to enter one.',
          );
        }

        const data = (await res.json()) as { reply?: string; error?: string };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || 'Santa could not hear the workshop bell just now.');
        }
        replyText = data.reply;
      }

      const santaMsg: ChatMessage = {
        id: `santa-${Date.now()}`,
        role: 'model',
        text: replyText,
        timestamp: formatTime(new Date()),
      };

      setMessages((prev) => [...prev, santaMsg]);
      recordActivity();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'The snowstorm delayed your letter. Please try sending it again.';
      setErrorText(msg);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessageToSanta(draft);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessageToSanta(draft);
    }
  };

  const handleRetryLast = () => {
    const lastUserIndex = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIndex === -1) return;
    const actualIndex = messages.length - 1 - lastUserIndex;
    const lastUserMessage = messages[actualIndex];
    const priorMessages = messages.slice(0, actualIndex);
    void sendMessageToSanta(lastUserMessage.text, priorMessages);
  };

  const handleResetChat = () => {
    for (const timerId of connectTimersRef.current) {
      window.clearTimeout(timerId);
    }
    connectTimersRef.current = [];

    try {
      window.localStorage.removeItem(STORAGE_KEYS.MESSAGES);
      window.localStorage.removeItem(STORAGE_KEYS.LAST_ACTIVITY);
      window.localStorage.removeItem(STORAGE_KEYS.LAST_FRESH_GREETING);
      window.localStorage.removeItem(STORAGE_KEYS.LAST_RETURN_GREETING);
      window.localStorage.removeItem(STORAGE_KEYS.LAST_OOO_MESSAGE);
    } catch {
      // Ignore storage removal errors
    }

    setMessages([]);
    setDraft('');
    setErrorText(null);
    setIsSending(false);
    setConnectionPhase('idle');
    setIsHoursModalOpen(false);
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#071A13] text-[#F8F2E4]">
      <SnowfallCanvas />

      <NorthPolePostmark onOpenParentSettings={() => setIsHoursModalOpen(true)} />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[310px_minmax(0,1fr)] lg:items-stretch lg:gap-8 lg:px-8 lg:py-8">
        {/* Left Workshop Terminal Sidebar */}
        <aside className="flex flex-col gap-5">
          <div className="overflow-hidden rounded-xl border border-[#D4AF37]/30 bg-[#0D281E]/95 p-4 shadow-lg">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-[#D4AF37]/35 bg-[#081C15]">
              {!portraitFailed ? (
                <img
                  src={santaPortraitImg}
                  alt="Santa Claus smiling beside the fireplace in his cozy North Pole workshop"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0E2E22] to-[#071A13] p-6 text-center">
                  <Gift className="h-12 w-12 text-[#E8C266]" aria-hidden="true" />
                  <p className="font-display text-lg text-[#FDF8EE]">Santa&apos;s Workshop</p>
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-[#D4AF37]/20 pt-3.5">
              <h2 className="font-display text-lg font-semibold text-[#FDF8EE]">
                Santa Claus
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#E8C266]/90">
                North Pole Workshop Terminal · {isSantaAvailable ? 'Online' : 'Away from Desk'}
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-[#E5DEC9]">
                {connectionPhase === 'ready' && isSantaAvailable
                  ? 'Send a message below to text straight with Santa at his North Pole desk.'
                  : 'Tap Connect to the North Pole below to ring Santa’s workshop terminal.'}
              </p>
            </div>
          </div>
        </aside>

        {/* Right Direct Messenger Thread & Composer */}
        <section
          aria-label="Messages with Santa"
          className="flex min-h-[540px] flex-col overflow-hidden rounded-xl border border-[#D4AF37]/30 bg-[#0B2219]/92 shadow-xl lg:h-[calc(100vh-148px)] lg:min-h-[600px]"
        >
          {/* Thread Subheader */}
          <div className="flex items-center justify-between border-b border-[#D4AF37]/20 bg-[#0D281E]/95 px-5 py-3.5">
            <div className="flex items-center gap-2.5 text-xs text-[#E8C266]/90 sm:text-sm">
              <span className="font-display font-semibold text-[#FDF8EE]">
                North Pole Direct Messenger
              </span>
              <span aria-hidden="true">·</span>
              <span>{isSantaAvailable ? "Connected to Santa's Desk" : 'Workshop Closed'}</span>
            </div>
            <span className="text-xs tabular-nums text-[#E5DEC9]/75">
              {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            </span>
          </div>

          {/* Scrollable Messages */}
          <div className="workshop-scroll flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
            {messages.length === 0 && (
              <div className="mx-auto my-8 max-w-md rounded-xl border border-[#D4AF37]/30 bg-[#0D281E]/90 p-6 text-center">
                <Radio className="mx-auto h-8 w-8 text-[#E8C266]" aria-hidden="true" />
                <h3 className="font-display mt-3 text-lg font-semibold text-[#FDF8EE]">
                  Santa&apos;s Desk Terminal Is Ready
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#E5DEC9]">
                  Press <strong className="text-[#E8C266]">Connect to the North Pole</strong> below to
                  chime Santa&apos;s workshop computer and start texting!
                </p>
              </div>
            )}

            {messages.map((message) => {
              const isSanta = message.role === 'model';

              if (isSanta) {
                return (
                  <article key={message.id} className="flex items-start gap-3 sm:gap-4">
                    <div className="mt-1 hidden h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#D4AF37]/55 bg-[#0D281E] sm:block">
                      {!portraitFailed ? (
                        <img
                          src={santaPortraitImg}
                          alt="Santa Claus"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#E8C266]">
                          <Gift className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="max-w-2xl flex-1 rounded-xl border border-[#B8922E]/60 bg-[#FAF3E3] px-5 py-4 text-[#12261C] shadow-sm">
                      <div className="flex items-center gap-2 border-b border-[#B8922E]/30 pb-2.5 text-xs text-[#3B2A1E]">
                        <span className="font-display text-sm font-bold text-[#6E171F]">
                          Santa Claus
                        </span>
                        <span aria-hidden="true">·</span>
                        <time className="font-medium tabular-nums text-[#3B2A1E]">
                          {message.timestamp}
                        </time>
                      </div>

                      <p className="mt-3 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-[#12261C] sm:text-base">
                        {message.text}
                      </p>
                    </div>
                  </article>
                );
              }

              return (
                <article key={message.id} className="flex justify-end">
                  <div className="max-w-xl rounded-xl border border-[#D4AF37]/35 bg-[#641B24] px-5 py-4 text-[#FDF8EE] shadow-sm">
                    <div className="flex items-center justify-end gap-2 text-xs text-[#F5DEB3]/85">
                      <span className="font-semibold text-[#F8E3A3]">You</span>
                      <span aria-hidden="true">·</span>
                      <time className="tabular-nums">{message.timestamp}</time>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed sm:text-base">
                      {message.text}
                    </p>
                  </div>
                </article>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-3 sm:gap-4" aria-live="polite">
                <div className="mt-1 hidden h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#D4AF37]/55 bg-[#0D281E] sm:block">
                  {!portraitFailed ? (
                    <img
                      src={santaPortraitImg}
                      alt="Santa Claus"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#E8C266]">
                      <Gift className="h-4 w-4" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#B8922E]/50 bg-[#FAF3E3] px-5 py-3.5 text-[#12261C]">
                  <p className="font-display text-sm font-medium italic text-[#3B2A1E]">
                    Santa is typing a reply at his desk...
                  </p>
                </div>
              </div>
            )}

            {errorText && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5989B]/45 bg-[#3A1218] px-4 py-3 text-sm text-[#FCE8E9]"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 shrink-0 text-[#F4B4B8]" aria-hidden="true" />
                  <span>{errorText}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRetryLast}
                  disabled={isSending}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F4B4B8]/40 bg-[#521A22] px-3.5 py-2 text-xs font-semibold text-[#FDF8EE] transition-colors hover:bg-[#6A232D]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try Sending Again</span>
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Connection Gate OR Text Input Composer */}
          <div className="border-t border-[#D4AF37]/25 bg-[#0D281E] p-4 sm:p-5">
            {connectionPhase !== 'ready' ? (
              <div className="flex flex-col items-center justify-center py-1">
                <button
                  type="button"
                  onClick={handleConnectToChat}
                  disabled={connectionPhase !== 'idle'}
                  className={`inline-flex min-h-[54px] w-full max-w-sm items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-6 py-3.5 text-base font-bold shadow-md transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDF8EE] ${
                    connectionPhase === 'connected_banner'
                      ? 'bg-[#2C6E49] text-[#FDF8EE]'
                      : 'bg-[#D4AF37] text-[#071A13] hover:bg-[#E8C266] disabled:cursor-wait disabled:opacity-90'
                  }`}
                >
                  {connectionPhase === 'idle' && (
                    <>
                      <Radio className="h-5 w-5" aria-hidden="true" />
                      <span>Connect to the North Pole</span>
                    </>
                  )}
                  {connectionPhase === 'connecting' && (
                    <>
                      <Radio className="h-5 w-5 animate-pulse" aria-hidden="true" />
                      <span>Connecting...</span>
                    </>
                  )}
                  {connectionPhase === 'connected_banner' && (
                    <>
                      <Check className="h-5 w-5" aria-hidden="true" />
                      <span>Connected!</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <label htmlFor="letter-input" className="sr-only">
                  Write a message to Santa Claus
                </label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <textarea
                    ref={textareaRef}
                    id="letter-input"
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Write your message to Santa here..."
                    disabled={isSending}
                    className="min-h-[54px] w-full flex-1 resize-none rounded-xl border border-[#D4AF37]/35 bg-[#071A13] px-4 py-3 text-base text-[#FDF8EE] placeholder:text-[#B9C6BE]/65 focus:border-[#E8C266] focus:outline-none focus:ring-2 focus:ring-[#E8C266]/35 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !draft.trim()}
                    className="inline-flex min-h-[54px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#071A13] shadow-sm transition-colors duration-150 hover:bg-[#E8C266] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDF8EE] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Send to Santa</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      <WorkshopHoursModal
        isOpen={isHoursModalOpen}
        config={scheduleConfig}
        familyDossier={familyDossier}
        apiKey={workshopApiKey}
        messageCount={messages.length}
        onChangeConfig={setScheduleConfig}
        onChangeFamilyDossier={setFamilyDossier}
        onChangeApiKey={setWorkshopApiKey}
        onResetChat={handleResetChat}
        onClose={() => setIsHoursModalOpen(false)}
      />
    </div>
  );
}
