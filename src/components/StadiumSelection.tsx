import React from 'react';
import { STADIUMS, WEATHER_PRESETS } from '../data/gameData';
import { MatchSelection } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface StadiumSelectionProps {
  selection: MatchSelection;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onBack: () => void;
}

export const StadiumSelection: React.FC<StadiumSelectionProps> = ({
  selection,
  onUpdateSelection,
  onBack,
}) => {
  const activeStadium = STADIUMS.find((s) => s.id === selection.stadiumId) ?? STADIUMS[0];
  const activeWeather =
    selection.weatherOverride && selection.weatherOverride !== 'auto'
      ? selection.weatherOverride
      : activeStadium.weather;

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg grid grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-stretch">
      {/* Left: Venue Cards */}
      <section className="col-span-12 lg:col-span-5 flex flex-col justify-between gap-gutter-md">
        <div className="rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md flex-1">
          <div>
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              Atmosphere &amp; Pitch Physics
            </span>
            <h2 className="font-headline text-headline-lg text-dark-on-surface uppercase tracking-tight">
              Stadium Selection
            </h2>
          </div>

          <div className="flex flex-col gap-gutter-sm flex-1">
            {STADIUMS.map((stadium) => {
              const selected = stadium.id === selection.stadiumId;
              return (
                <button
                  key={stadium.id}
                  type="button"
                  onClick={() => {
                    soundFx.playConfirm();
                    onUpdateSelection({ stadiumId: stadium.id });
                  }}
                  className={`text-left rounded-md p-gutter-md flex items-center justify-between gap-gutter-md transition-colors cursor-pointer ${
                    selected
                      ? 'bg-dark-surface-container-high border-2 border-electric-blue'
                      : 'bg-dark-surface-container-low border border-dark-outline-variant hover:border-electric-blue'
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-electric-blue uppercase">
                      {stadium.city} • {stadium.capacity}
                    </span>
                    <span className="font-headline text-title-lg text-dark-on-surface uppercase">
                      {stadium.name}
                    </span>
                    <span className="font-body text-body-md text-dark-on-surface-variant">
                      {stadium.conditionLabel}
                    </span>
                  </div>
                  <span
                    className={`material-symbols-outlined text-3xl ${
                      selected ? 'text-electric-blue' : 'text-metallic-silver'
                    }`}
                    aria-hidden="true"
                  >
                    {stadium.weather === 'rain_night' ? 'rainy' : 'stadium'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Match Weather Selection */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              Match Weather Override
            </span>
            <div className="grid grid-cols-5 gap-1">
              {WEATHER_PRESETS.map((w) => {
                const selected = (selection.weatherOverride ?? 'auto') === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSelection({ weatherOverride: w.id });
                    }}
                    className={`py-2 px-1 rounded border flex flex-col items-center gap-0.5 text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                    }`}
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      {w.icon}
                    </span>
                    <span className="font-label text-[10px] uppercase">{w.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onBack();
            }}
            className="w-full px-gutter-lg py-gutter-md rounded bg-electric-blue text-dark-on-primary-container font-headline text-title-md uppercase hover:brightness-110 transition-all cursor-pointer"
          >
            Confirm Venue &amp; Return
          </button>
        </div>
      </section>

      {/* Right: Turf & Floodlight Preview */}
      <section className="col-span-12 lg:col-span-7 rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="font-label text-label-sm text-metallic-silver uppercase tracking-widest">
              Live Pitch Calibration
            </span>
            <h3 className="font-display text-headline-lg text-dark-on-surface uppercase italic">
              {activeStadium.name}
            </h3>
          </div>
          <span className="font-mono text-mono-sm text-electric-blue uppercase">
            {activeStadium.conditionLabel}
          </span>
        </div>

        {/* Turf Surface Preview */}
        <div className="relative flex-1 min-h-[280px] rounded-md overflow-hidden border border-dark-outline-variant">
          <svg viewBox="0 0 200 120" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="0" width="200" height="120" fill={activeStadium.turfPrimary} />
            {[0, 40, 80, 120, 160].map((x) => (
              <rect key={x} x={x} y="0" width="20" height="120" fill={activeStadium.turfStripe} />
            ))}
            <rect x="8" y="8" width="184" height="104" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
            <line x1="100" y1="8" x2="100" y2="112" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
            <circle cx="100" cy="60" r="16" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
            <rect x="8" y="32" width="26" height="56" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
            <rect x="166" y="32" width="26" height="56" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
          </svg>

          {activeWeather === 'rain_night' && (
            <div
              className="absolute inset-0 pointer-events-none opacity-35"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(108deg, transparent, transparent 14px, rgba(185,200,222,0.5) 14px, rgba(185,200,222,0.5) 15px)',
              }}
            />
          )}

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at 50% 0%, ${
                activeWeather === 'clear_day'
                  ? '#FDE04730'
                  : activeWeather === 'cloudy_day'
                  ? '#94A3B828'
                  : `${activeStadium.ambientGlow}22`
              }, transparent 65%)`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <div className="rounded-sm bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <div className="font-label text-label-sm text-dark-on-surface-variant uppercase">Capacity</div>
            <div className="font-mono text-title-lg text-dark-on-surface tabular-nums">{activeStadium.capacity}</div>
          </div>
          <div className="rounded-sm bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <div className="font-label text-label-sm text-dark-on-surface-variant uppercase">Ball Glide Factor</div>
            <div className="font-mono text-title-lg text-electric-blue tabular-nums">
              {activeWeather === 'rain_night' ? '0.991' : activeStadium.ballFriction.toFixed(3)}
            </div>
          </div>
          <div className="rounded-sm bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md">
            <div className="font-label text-label-sm text-dark-on-surface-variant uppercase">Broadcast Lighting</div>
            <div className="font-title text-title-md text-dark-on-surface">
              {activeWeather === 'clear_day'
                ? 'Sunny Daylight'
                : activeWeather === 'cloudy_day'
                ? 'Cloudy Overcast'
                : activeWeather === 'rain_night'
                ? 'Storm Floods'
                : 'Night Floodlights'}
            </div>
          </div>
        </div>

        <p className="font-body text-body-md text-dark-on-surface-variant">{activeStadium.atmosphereNote}</p>
      </section>
    </main>
  );
};
