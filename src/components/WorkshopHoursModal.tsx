import { useEffect, useState } from 'react';
import { Clock, Eye, EyeOff, RotateCcw, Trash2, X } from 'lucide-react';
import { DEFAULT_FAMILY_DOSSIER } from '../utils/santaInstructions';
import {
  DEFAULT_SCHEDULE_CONFIG,
  formatTime24To12,
  isSantaWithinAvailableHours,
  type ScheduleOverrideMode,
  type WorkshopScheduleConfig,
} from '../utils/santaSchedule';

interface WorkshopHoursModalProps {
  isOpen: boolean;
  config: WorkshopScheduleConfig;
  familyDossier: string;
  apiKey: string;
  messageCount: number;
  onChangeConfig: (next: WorkshopScheduleConfig) => void;
  onChangeFamilyDossier: (next: string) => void;
  onChangeApiKey: (next: string) => void;
  onResetChat: () => void;
  onClose: () => void;
}

export function WorkshopHoursModal({
  isOpen,
  config,
  familyDossier,
  apiKey,
  messageCount,
  onChangeConfig,
  onChangeFamilyDossier,
  onChangeApiKey,
  onResetChat,
  onClose,
}: WorkshopHoursModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmingReset(false);
      setShowApiKey(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isCurrentlyOnline = isSantaWithinAvailableHours(config);

  const modes: Array<{ value: ScheduleOverrideMode; label: string; detail: string }> = [
    {
      value: 'schedule',
      label: 'Daily Schedule',
      detail: `Active ${formatTime24To12(config.startTime)} – ${formatTime24To12(config.endTime)} local time`,
    },
    {
      value: 'always_open',
      label: 'Always Available (Override)',
      detail: 'Santa replies live at any hour',
    },
    {
      value: 'always_closed',
      label: 'Out of Office (Override)',
      detail: 'Terminal sends automated workshop replies',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workshop-hours-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="workshop-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#D4AF37]/45 bg-[#0B2219] p-6 text-[#F8F2E4] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/25 pb-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-[#E8C266]" aria-hidden="true" />
            <div>
              <h2 id="workshop-hours-title" className="font-display text-lg font-semibold text-[#FDF8EE]">
                Parent Workshop Controls
              </h2>
              <p className="text-xs text-[#E8C266]/85">
                Current Terminal Status: {isCurrentlyOnline ? 'Online' : 'Out of Office'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close parent workshop controls"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#071A13] text-[#FDF8EE] transition-colors hover:border-[#E8C266]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold tracking-wide text-[#E8C266]">
              Availability Mode
            </legend>
            {modes.map((mode) => {
              const selected = config.overrideMode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, overrideMode: mode.value })}
                  className={`flex w-full flex-col rounded-lg border px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'border-[#E8C266] bg-[#133629] text-[#FDF8EE]'
                      : 'border-[#D4AF37]/25 bg-[#071A13]/80 text-[#E5DEC9] hover:border-[#D4AF37]/50'
                  }`}
                >
                  <span className="text-sm font-semibold">{mode.label}</span>
                  <span className="mt-0.5 text-xs text-[#E8C266]/80">{mode.detail}</span>
                </button>
              );
            })}
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="santa-start-time"
                className="block text-xs font-medium text-[#E8C266]"
              >
                Opens At
              </label>
              <input
                id="santa-start-time"
                type="time"
                value={config.startTime}
                disabled={config.overrideMode !== 'schedule'}
                onChange={(e) =>
                  onChangeConfig({ ...config, startTime: e.target.value || '15:00' })
                }
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4AF37]/35 bg-[#071A13] px-3 py-2 text-sm tabular-nums text-[#FDF8EE] focus:border-[#E8C266] focus:outline-none disabled:opacity-45"
              />
            </div>

            <div>
              <label
                htmlFor="santa-end-time"
                className="block text-xs font-medium text-[#E8C266]"
              >
                Closes At
              </label>
              <input
                id="santa-end-time"
                type="time"
                value={config.endTime}
                disabled={config.overrideMode !== 'schedule'}
                onChange={(e) =>
                  onChangeConfig({ ...config, endTime: e.target.value || '21:00' })
                }
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4AF37]/35 bg-[#071A13] px-3 py-2 text-sm tabular-nums text-[#FDF8EE] focus:border-[#E8C266] focus:outline-none disabled:opacity-45"
              />
            </div>
          </div>

          {/* Family Knowledge Bank (Dossier) */}
          <div className="border-t border-[#D4AF37]/20 pt-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="family-dossier"
                className="block text-xs font-semibold text-[#E8C266]"
              >
                Family Knowledge Bank (Dossier)
              </label>
              <button
                type="button"
                onClick={() => onChangeFamilyDossier(DEFAULT_FAMILY_DOSSIER)}
                className="text-xs font-medium text-[#E5DEC9]/85 underline decoration-[#D4AF37]/40 underline-offset-2 hover:text-[#FDF8EE]"
              >
                Restore Template
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#E5DEC9]/80">
              Saved locally in this browser. Santa automatically uses these details while keeping his core North Pole rules.
            </p>
            <textarea
              id="family-dossier"
              rows={7}
              value={familyDossier}
              onChange={(e) => onChangeFamilyDossier(e.target.value)}
              placeholder={DEFAULT_FAMILY_DOSSIER}
              className="workshop-scroll mt-2 w-full rounded-lg border border-[#D4AF37]/35 bg-[#071A13] px-3 py-2.5 text-xs leading-relaxed text-[#FDF8EE] placeholder:text-[#B9C6BE]/55 focus:border-[#E8C266] focus:outline-none"
            />
          </div>

          {/* Workshop Connection Key (Gemini API Key) */}
          <div className="border-t border-[#D4AF37]/20 pt-4">
            <label
              htmlFor="workshop-api-key"
              className="block text-xs font-semibold text-[#E8C266]"
            >
              Workshop Connection Key (Gemini API Key)
            </label>
            <p className="mt-1 text-xs leading-relaxed text-[#E5DEC9]/80">
              Saved locally for standalone hosting (like GitHub Pages). Leave blank when using the built-in server key.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                id="workshop-api-key"
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste key for standalone browser hosting..."
                className="min-h-[42px] w-full flex-1 rounded-lg border border-[#D4AF37]/35 bg-[#071A13] px-3 py-2 text-xs text-[#FDF8EE] placeholder:text-[#B9C6BE]/55 focus:border-[#E8C266] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                aria-label={showApiKey ? 'Hide connection key' : 'Show connection key'}
                className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/35 bg-[#071A13] text-[#E8C266] transition-colors hover:border-[#E8C266]"
              >
                {showApiKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Parent Chat History Reset */}
          <div className="border-t border-[#D4AF37]/20 pt-4">
            {!confirmingReset ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#E8C266]">Saved Chat History</p>
                  <p className="mt-0.5 text-xs tabular-nums text-[#E5DEC9]/80">
                    {messageCount} {messageCount === 1 ? 'message' : 'messages'} stored
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5989B]/45 bg-[#3A1218] px-3.5 py-2 text-xs font-semibold text-[#FCE8E9] transition-colors hover:bg-[#521A22]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Chat</span>
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-[#E5989B]/45 bg-[#3A1218] p-3.5">
                <p className="text-xs font-medium leading-relaxed text-[#FCE8E9]">
                  Are you sure you want to clear all messages?
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-lg border border-[#D4AF37]/30 bg-[#071A13] px-3 py-1.5 text-xs font-medium text-[#E5DEC9] hover:text-[#FDF8EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingReset(false);
                      onResetChat();
                    }}
                    className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-lg bg-[#9E2A2B] px-3.5 py-1.5 text-xs font-bold text-[#FDF8EE] hover:bg-[#B23234]"
                  >
                    Yes, Clear Messages
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF37]/20 pt-4">
          <button
            type="button"
            onClick={() => onChangeConfig(DEFAULT_SCHEDULE_CONFIG)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4AF37]/30 bg-[#071A13] px-3.5 py-2 text-xs font-medium text-[#E5DEC9] hover:border-[#E8C266] hover:text-[#FDF8EE]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset 3–9 PM</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#071A13] hover:bg-[#E8C266]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
