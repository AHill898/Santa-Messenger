import { useRef, useState } from 'react';
import { Compass } from 'lucide-react';
import postmarkCrestImg from '../assets/images/north_pole_postmark_crest_1796789020932.jpg';

interface NorthPolePostmarkProps {
  onOpenParentSettings: () => void;
}

export function NorthPolePostmark({ onOpenParentSettings }: NorthPolePostmarkProps) {
  const [crestFailed, setCrestFailed] = useState(false);
  const clickTimestampsRef = useRef<number[]>([]);

  const handlePostmarkClick = () => {
    const now = Date.now();
    const recent = clickTimestampsRef.current.filter((t) => now - t < 700);
    recent.push(now);
    clickTimestampsRef.current = recent;

    if (recent.length >= 3) {
      clickTimestampsRef.current = [];
      onOpenParentSettings();
    }
  };

  return (
    <header className="relative z-10 border-b border-[#D4AF37]/25 bg-[#092118]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Postmark Crest + Title (Triple-click for hidden parent settings) */}
        <div
          onClick={handlePostmarkClick}
          className="flex min-w-0 cursor-default select-none items-center gap-3.5"
        >
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#D4AF37]/50 bg-[#0D281E] shadow-sm">
            {!crestFailed ? (
              <img
                src={postmarkCrestImg}
                alt="North Pole Workshop Brass Crest"
                referrerPolicy="no-referrer"
                onError={() => setCrestFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#E8C266]">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h1 className="font-display truncate text-xl font-semibold tracking-tight text-[#FDF8EE] sm:text-2xl">
              North Pole Direct Messenger
            </h1>
            <p className="truncate text-xs text-[#E8C266]/85 sm:text-sm">
              Official Workshop Post · Route 1225 · North Pole
            </p>
          </div>
        </div>

        {/* Zone 2: Classic Postal Cancellation Stamp SVG (Triple-clickable for hidden parent controls) */}
        <div className="flex shrink-0 items-center gap-3">
          <div
            onClick={handlePostmarkClick}
            aria-hidden="true"
            className="hidden cursor-default select-none items-center gap-2 text-[#D4AF37]/65 md:flex"
          >
            <svg
              width="184"
              height="56"
              viewBox="0 0 184 56"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0"
            >
              {/* Outer & Inner Postmark Rings */}
              <circle cx="30" cy="28" r="24" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2 2" />
              <circle cx="30" cy="28" r="19" stroke="currentColor" strokeWidth="1" />
              <text
                x="30"
                y="22"
                textAnchor="middle"
                fill="currentColor"
                fontSize="5.5"
                fontWeight="700"
                letterSpacing="0.08em"
              >
                NORTH POLE
              </text>
              <line x1="14" y1="26" x2="46" y2="26" stroke="currentColor" strokeWidth="0.75" />
              <text
                x="30"
                y="33"
                textAnchor="middle"
                fill="currentColor"
                fontSize="6.5"
                fontWeight="600"
                letterSpacing="0.06em"
              >
                DEC 2026
              </text>
              <line x1="14" y1="36" x2="46" y2="36" stroke="currentColor" strokeWidth="0.75" />
              <text
                x="30"
                y="43"
                textAnchor="middle"
                fill="currentColor"
                fontSize="4.8"
                letterSpacing="0.06em"
              >
                EXPRESS POST
              </text>

              {/* Classic Wavy Cancellation Lines */}
              <path
                d="M62 15 Q74 10, 86 15 T110 15 T134 15 T158 15 T180 15"
                stroke="currentColor"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path
                d="M62 23.5 Q74 18.5, 86 23.5 T110 23.5 T134 23.5 T158 23.5 T180 23.5"
                stroke="currentColor"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path
                d="M62 32 Q74 27, 86 32 T110 32 T134 32 T158 32 T180 32"
                stroke="currentColor"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path
                d="M62 40.5 Q74 35.5, 86 40.5 T110 40.5 T134 40.5 T158 40.5 T180 40.5"
                stroke="currentColor"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </header>
  );
}
