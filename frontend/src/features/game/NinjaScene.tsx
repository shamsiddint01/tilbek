import { Maximize2, Minimize2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { NinjaCharacter } from './NinjaCharacter'
import type { GamePhase, Planet } from './game-logic'
import type { NinjaVocabularyPair } from './game-data'

interface NinjaSceneProps {
  phase: GamePhase
  planet: Planet
  planetLabel: string
  progress: number
  running: boolean
  word?: NinjaVocabularyPair
  promptLabel: string
  enteringLabel: string
  transitioning: boolean
  ninjaLabel: string
  /** Whether the game fills the screen. */
  big: boolean
  onEnlarge: () => void
  onShrink: () => void
}

const grassBlades = Array.from({ length: 42 }, (_, index) => ({
  x: index * 30 - 8,
  height: 7 + ((index * 7) % 12),
}))

const stars = Array.from({ length: 56 }, (_, index) => ({
  x: (index * 193 + 29) % 1180 + 10,
  y: (index * 71 + 17) % 235 + 12,
  radius: 1 + (index % 3) * 0.55,
}))

const dust = Array.from({ length: 24 }, (_, index) => ({
  x: (index * 83 + 26) % 1170 + 15,
  y: (index * 47 + 40) % 240 + 40,
  radius: 1.5 + (index % 4) * 0.8,
}))

export function NinjaScene({
  big,
  enteringLabel,
  ninjaLabel,
  onEnlarge,
  onShrink,
  phase,
  planet,
  planetLabel,
  progress,
  promptLabel,
  running,
  transitioning,
  word,
}: NinjaSceneProps) {
  const { t } = useTranslation()
  const sceneRef = useRef<HTMLDivElement | null>(null)
  const [sceneSize, setSceneSize] = useState({ width: 0, height: 0 })
  const cameraOffset = Math.max(progress * 74 - 60, 0)
  const platformY = 360 - progress * 74 + cameraOffset
  const runnerPosition = projectScenePosition(
    platformX(progress),
    platformY,
    sceneSize.width,
    sceneSize.height,
  )

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const observer = new ResizeObserver(([entry]) => {
      setSceneSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    })
    observer.observe(scene)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className={`ninja-scene ninja-scene--${planet}${transitioning ? ' ninja-scene--transitioning' : ''}`}
      onClick={big ? undefined : onEnlarge}
      ref={sceneRef}
    >
      <button
        aria-label={t(big ? 'game.exitFullScreen' : 'game.fullScreen')}
        className="ninja-scene__resize"
        onClick={(event) => {
          event.stopPropagation()
          if (big) onShrink()
          else onEnlarge()
        }}
        title={t(big ? 'game.exitFullScreen' : 'game.fullScreen')}
        type="button"
      >
        {big ? (
          <Minimize2 aria-hidden="true" size={22} />
        ) : (
          <Maximize2 aria-hidden="true" size={22} />
        )}
      </button>
      <div className="ninja-scene__world" key={planet}>
        <svg
          aria-hidden="true"
          className="ninja-scene__landscape"
          preserveAspectRatio="xMidYMid slice"
          viewBox={`${-sceneShift(sceneSize.width, sceneSize.height)} 0 1200 460`}
        >
          <defs>
            <linearGradient id="earth-sky" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#60c5f3" />
              <stop offset="0.7" stopColor="#c9f3ff" />
              <stop offset="1" stopColor="#f4fbd4" />
            </linearGradient>
            <linearGradient id="mars-sky" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#ee835d" />
              <stop offset="0.72" stopColor="#f7bd78" />
              <stop offset="1" stopColor="#d97950" />
            </linearGradient>
            <linearGradient id="saturn-sky" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#172755" />
              <stop offset="0.55" stopColor="#342b70" />
              <stop offset="1" stopColor="#705092" />
            </linearGradient>
            <linearGradient id="galaxy-sky" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#090c27" />
              <stop offset="0.5" stopColor="#191c4c" />
              <stop offset="1" stopColor="#4a236d" />
            </linearGradient>
            <linearGradient id="earth-ground" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#83cf61" />
              <stop offset="1" stopColor="#31884d" />
            </linearGradient>
            <linearGradient id="mars-ground" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#d77b46" />
              <stop offset="1" stopColor="#793d36" />
            </linearGradient>
            <linearGradient id="space-ground" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#544184" />
              <stop offset="1" stopColor="#191d47" />
            </linearGradient>
            <linearGradient id="galaxy-ground" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#403263" />
              <stop offset="1" stopColor="#12162f" />
            </linearGradient>
            <radialGradient id="nebula-glow">
              <stop offset="0" stopColor="#ff8bcc" stopOpacity=".78" />
              <stop offset=".55" stopColor="#9b74ff" stopOpacity=".38" />
              <stop offset="1" stopColor="#6b72ff" stopOpacity="0" />
            </radialGradient>
            <filter height="180%" id="soft-glow" width="180%" x="-40%" y="-40%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
          </defs>

          {planet === 'earth' && <EarthLandscape progress={progress} />}
          {planet === 'mars' && <MarsLandscape progress={progress} />}
          {planet === 'saturn' && <SaturnLandscape progress={progress} />}
          {planet === 'galaxy' && <GalaxyLandscape progress={progress} />}
          <AscentPlatforms
            cameraOffset={cameraOffset}
            currentLevel={progress}
            planet={planet}
          />
        </svg>
      </div>

      <div className="ninja-scene__horizon" />
      {word && (
        <div
          className="ninja-scene__word"
          style={
            {
              '--at': `${runnerPosition.left}%`,
              bottom: `calc(${runnerPosition.bottom}% + var(--word-lift, clamp(110px, 12vw, 145px)))`,
              left: `${runnerPosition.left}%`,
            } as CSSProperties
          }
        >
          <span>{promptLabel}</span>
          <strong>{word.uzbek.toLocaleUpperCase('uz-UZ')}</strong>
        </div>
      )}
      <div
        aria-label={ninjaLabel}
        className={[
          'ninja-scene__runner',
          running ? 'ninja-scene__runner--running' : '',
          phase === 'jumping' ? 'ninja-scene__runner--jumping' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        role="img"
        style={{
          bottom: `${runnerPosition.bottom}%`,
          left: `${runnerPosition.left}%`,
        }}
      >
        <NinjaCharacter />
      </div>
      {transitioning && (
        <div aria-live="polite" className="ninja-scene__transition">
          <span>{enteringLabel}</span>
          <strong>{planetLabel}</strong>
        </div>
      )}
    </div>
  )
}

/** On a narrow scene the pillars, which stand left of the middle, move to the middle. */
function sceneShift(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 0
  const visible = width / Math.max(width / 1200, height / 460)
  return Math.min(100, (1200 - visible) / 2)
}

function projectScenePosition(
  x: number,
  y: number,
  width: number,
  height: number,
): { left: number; bottom: number } {
  if (width <= 0 || height <= 0) {
    return { left: (x / 1200) * 100, bottom: ((460 - y) / 460) * 100 }
  }

  const scale = Math.max(width / 1200, height / 460)
  const screenX = (x + sceneShift(width, height)) * scale - (1200 * scale - width) / 2
  const screenY = y * scale - (460 * scale - height) / 2
  return {
    left: (screenX / width) * 100,
    bottom: ((height - screenY) / height) * 100,
  }
}

function platformX(level: number): number {
  return [445, 535, 475, 550][level % 4]
}

function AscentPlatforms({
  cameraOffset,
  currentLevel,
  planet,
}: {
  cameraOffset: number
  currentLevel: number
  planet: Planet
}) {
  const firstLevel = Math.max(0, currentLevel - 3)
  const lastLevel = currentLevel + 4

  return (
    <g
      className="ninja-scene__platforms"
      transform={`translate(0 ${cameraOffset})`}
    >
      {Array.from({ length: lastLevel - firstLevel + 1 }, (_, index) => {
        const level = firstLevel + index
        return (
          <g
            className={`ninja-platform ninja-platform--${planet}`}
            key={`platform-${level}`}
            transform={`translate(${platformX(level)} ${360 - level * 74})`}
          >
            <path
              className="ninja-platform__column"
              d="M-31 13h62l12 69h-86Z"
            />
            <path
              className="ninja-platform__side"
              d="M31 13h31l12 69H43Z"
            />
            <rect
              className="ninja-platform__cap"
              height="21"
              rx="8"
              width="182"
              x="-91"
              y="0"
            />
            <path
              className="ninja-platform__shine"
              d="M-76 6h76"
              fill="none"
              strokeLinecap="round"
              strokeWidth="3"
            />
          </g>
        )
      })}
    </g>
  )
}

function EarthLandscape({ progress }: { progress: number }) {
  return (
    <>
      <rect fill="url(#earth-sky)" height="460" width="1200" />
      <circle cx="1018" cy="82" fill="#fff5a8" r="37" />
      <circle cx="1018" cy="82" fill="#fff5a8" opacity=".18" r="59" />
      <g className="scene-cloud scene-cloud--one" transform="translate(78 78)">
        <ellipse cx="0" cy="24" fill="#fff" opacity=".88" rx="58" ry="17" />
        <circle cx="-24" cy="14" fill="#fff" r="20" />
        <circle cx="5" cy="6" fill="#fff" r="29" />
        <circle cx="34" cy="15" fill="#fff" r="21" />
      </g>
      <g className="scene-cloud scene-cloud--two" transform="translate(780 116)">
        <ellipse cx="0" cy="20" fill="#fff" opacity=".82" rx="49" ry="15" />
        <circle cx="-22" cy="13" fill="#fff" r="17" />
        <circle cx="5" cy="6" fill="#fff" r="23" />
        <circle cx="28" cy="14" fill="#fff" r="18" />
      </g>
      <g style={{ transform: `translateX(${-progress * 1.2}px)` }}>
        <path d="M0 278 144 128l133 150 138-174 162 174 116-137 151 137 145-165 211 165v93H0Z" fill="#8da8a2" />
        <path d="m93 183 51-55 48 54-22-9-24 13-22-14-19 11Zm273-1 49-58 49 58-26-10-24 14-22-14-15 10Zm398 24 48-57 52 60-27-10-26 13-22-14-16 8Zm322-18 59-66 63 72-31-13-26 13-27-15-19 11Z" fill="#eef5ed" opacity=".9" />
      </g>
      <g style={{ transform: `translateX(${-progress * 2.4}px)` }}>
        <path d="M0 286q143-74 287-4t283 3 284-10 346 8v109H0Z" fill="#76b871" />
        <path d="M0 322q165-88 324 0t324-2 294-4 258 8v102H0Z" fill="#4a9a62" />
        <Tree x={160} y={259} scale={0.78} />
        <Tree x={856} y={264} scale={0.64} />
        <Tree x={1080} y={262} scale={0.82} />
      </g>
      <path d="M0 344q148-22 303 5t313-1 305-7 279 3v116H0Z" fill="url(#earth-ground)" />
      <path d="M0 374q215-21 420 2t389-5 391 4v85H0Z" fill="#338650" opacity=".42" />
      {grassBlades.map((blade, index) => (
        <path
          className="earth-grass-blade"
          d={`M${blade.x} 357q-7-${blade.height} -3-${blade.height + 5}M${blade.x} 357q2-${blade.height - 2} 7-${blade.height + 6}`}
          key={`grass-${index}`}
          stroke={index % 2 ? '#b5e47b' : '#d0eb8c'}
          strokeLinecap="round"
          strokeWidth="2"
          style={{ animationDelay: `${(index % 8) * -0.17}s` }}
        />
      ))}
      <g className="earth-flower" transform="translate(790 352)">
        <path d="M0 17q-2-10 2-17" fill="none" stroke="#286f49" strokeWidth="2" />
        <circle cx="2" cy="-2" fill="#f3d850" r="4" />
        <circle cx="-3" cy="-2" fill="#fff3a6" r="3" />
        <circle cx="7" cy="-2" fill="#fff3a6" r="3" />
        <circle cx="2" cy="-7" fill="#fff3a6" r="3" />
        <circle cx="2" cy="3" fill="#fff3a6" r="3" />
      </g>
      <path d="M513 377q13-12 26 0-13 9-26 0Zm405-5q10-9 20 0-10 8-20 0Z" fill="#e2e8c1" opacity=".48" />
    </>
  )
}

function Tree({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-5 62h11v40H-5Z" fill="#79533b" />
      <circle cx="0" cy="37" fill="#408b57" r="31" />
      <circle cx="-20" cy="47" fill="#4d9b5b" r="20" />
      <circle cx="18" cy="47" fill="#317b4d" r="23" />
      <circle cx="-3" cy="22" fill="#65ad63" r="20" />
    </g>
  )
}

function MarsLandscape({ progress }: { progress: number }) {
  return (
    <>
      <rect fill="url(#mars-sky)" height="460" width="1200" />
      <circle cx="950" cy="90" fill="#ffe2a1" opacity=".85" r="48" />
      <circle cx="950" cy="90" fill="#ffc37b" opacity=".16" r="74" />
      <path d="M0 232q194-74 383-19t410-10 407 10v120H0Z" fill="#c66b52" opacity=".47" />
      <g style={{ transform: `translateX(${-progress * 1.6}px)` }}>
        <path d="m0 318 110-101 89 71 130-134 135 145 146-102 113 72 115-137 113 120 108-76 141 117v87H0Z" fill="#a95447" />
        <path d="m244 270 85-116 76 112-40-18-34 20-40-18Zm502 10 77-126 90 132-45-18-31 16-43-19Zm297-6 55-84 70 95-35-12-27 13-32-14Z" fill="#e18c65" opacity=".8" />
      </g>
      <path d="M0 325q142-15 297 10t310-8 303 4 290-2v131H0Z" fill="url(#mars-ground)" />
      <path d="M0 380q198-26 402-6t372-2 426 0v88H0Z" fill="#7e3e39" opacity=".52" />
      <g style={{ transform: `translateX(${-progress * 3.2}px)` }}>
        <ellipse cx="300" cy="371" fill="#723b39" opacity=".52" rx="42" ry="9" />
        <ellipse cx="300" cy="367" fill="#ba6850" rx="26" ry="5" />
        <ellipse cx="934" cy="394" fill="#723b39" opacity=".48" rx="57" ry="11" />
        <ellipse cx="934" cy="390" fill="#ba6850" rx="37" ry="6" />
        <path d="m604 360 29-34 30 39-27-8Zm-417 42 21-27 27 31-23-4Zm823-22 38-42 38 47-31-9Z" fill="#874541" />
      </g>
      {dust.map((particle, index) => (
        <circle
          className="mars-dust"
          cx={particle.x}
          cy={particle.y}
          fill="#ffe1b3"
          key={`dust-${index}`}
          opacity=".62"
          r={particle.radius}
          style={{ animationDelay: `${(index % 9) * -0.8}s` }}
        />
      ))}
      <path d="M0 344q135 3 251-7" fill="none" opacity=".35" stroke="#ffc28a" strokeWidth="2" />
    </>
  )
}

function SaturnLandscape({ progress }: { progress: number }) {
  return (
    <>
      <rect fill="url(#saturn-sky)" height="460" width="1200" />
      {stars.map((star, index) => (
        <circle
          className="space-star"
          cx={star.x}
          cy={star.y}
          fill={index % 4 === 0 ? '#d9c9ff' : '#fff'}
          key={`saturn-star-${index}`}
          r={star.radius}
          style={{ animationDelay: `${(index % 7) * -0.3}s` }}
        />
      ))}
      <g className="saturn-planet" transform="translate(939 143)">
        <ellipse
          fill="none"
          rx="145"
          ry="35"
          stroke="#f8c7a2"
          strokeWidth="15"
          transform="rotate(-18)"
        />
        <ellipse
          fill="none"
          opacity=".75"
          rx="163"
          ry="42"
          stroke="#a9c5ff"
          strokeWidth="7"
          transform="rotate(-18)"
        />
        <circle cx="0" cy="0" fill="#eeb27d" r="58" />
        <path d="M-55-8q55-21 110 0v14q-55-18-110 1Zm-33 20q88-21 176 0v11q-88-18-176 0Z" fill="#c77c82" opacity=".76" />
        <ellipse fill="none" rx="145" ry="35" stroke="#f5deb2" strokeWidth="8" transform="rotate(-18)" />
      </g>
      <path d="M0 303q194-62 384-10t405-3 411 5v165H0Z" fill="#554883" opacity=".77" />
      <g style={{ transform: `translateX(${-progress * 2}px)` }}>
        <path d="m0 365 98-47 75 29 107-67 130 75 105-33 112 39 113-68 100 50 127-77 132 66v98H0Z" fill="url(#space-ground)" />
        <path d="M0 405q155-17 300 0t295-5 311 9 294-6v57H0Z" fill="#3c315f" />
        <path d="m121 356 54-9 34 14-53 11Zm619 17 42-15 44 14-51 9Zm276-21 45-18 46 20-57 5Z" fill="#9b7ac4" opacity=".62" />
      </g>
      {dust.slice(0, 15).map((particle, index) => (
        <circle
          className="space-particle"
          cx={particle.x}
          cy={particle.y + 35}
          fill="#c8b7ff"
          key={`saturn-particle-${index}`}
          r={particle.radius}
          style={{ animationDelay: `${(index % 6) * -0.7}s` }}
        />
      ))}
    </>
  )
}

function GalaxyLandscape({ progress }: { progress: number }) {
  return (
    <>
      <rect fill="url(#galaxy-sky)" height="460" width="1200" />
      <ellipse
        cx="648"
        cy="166"
        fill="url(#nebula-glow)"
        filter="url(#soft-glow)"
        rx="337"
        ry="115"
      />
      <ellipse cx="212" cy="119" fill="#258dc1" filter="url(#soft-glow)" opacity=".34" rx="105" ry="44" />
      <ellipse cx="756" cy="107" fill="#e45aa4" filter="url(#soft-glow)" opacity=".31" rx="148" ry="47" />
      <g className="galaxy-swirl" transform="translate(838 137)">
        <ellipse fill="none" opacity=".57" rx="119" ry="27" stroke="#f1b6ff" strokeWidth="3" transform="rotate(-24)" />
        <ellipse fill="none" opacity=".38" rx="87" ry="18" stroke="#9be5ff" strokeWidth="5" transform="rotate(18)" />
        <circle cx="0" cy="0" fill="#fff2b0" r="19" />
        <circle cx="0" cy="0" fill="#fff" filter="url(#soft-glow)" opacity=".62" r="32" />
      </g>
      {stars.map((star, index) => (
        <circle
          className="space-star"
          cx={star.x}
          cy={star.y}
          fill={index % 5 === 0 ? '#ffddab' : '#fff'}
          key={`galaxy-star-${index}`}
          r={star.radius + (index % 11 === 0 ? 1 : 0)}
          style={{ animationDelay: `${(index % 8) * -0.27}s` }}
        />
      ))}
      <path d="M0 337q180-39 363 0t369-5 468 7v121H0Z" fill="#322b58" opacity=".75" />
      <g style={{ transform: `translateX(${-progress * 2.8}px)` }}>
        <path d="M0 369q146-34 300 2t314-2 304-1 282 1v91H0Z" fill="url(#galaxy-ground)" />
        <path d="M0 391h1200" fill="none" opacity=".47" stroke="#a783eb" strokeWidth="2" />
        <path d="M0 424h1200" fill="none" opacity=".26" stroke="#64d8f8" strokeWidth="1" />
        <path d="M0 394h1200v66H0Z" fill="none" opacity=".25" stroke="#a783eb" strokeWidth="1" strokeDasharray="7 19" />
      </g>
      {dust.slice(0, 18).map((particle, index) => (
        <circle
          className="space-particle"
          cx={particle.x}
          cy={particle.y}
          fill={index % 2 ? '#ffb8ed' : '#94e9ff'}
          key={`galaxy-particle-${index}`}
          r={particle.radius}
          style={{ animationDelay: `${(index % 8) * -0.55}s` }}
        />
      ))}
    </>
  )
}
