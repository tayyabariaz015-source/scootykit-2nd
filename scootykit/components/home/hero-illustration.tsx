export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 420" className={className} role="img" aria-label="Illustration of an electric scooty">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#D0FF00" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#7B66BA" stopOpacity="0.22" />
          <stop offset="1" stopColor="#55428B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFCF6" />
          <stop offset="1" stopColor="#E4DFD5" />
        </linearGradient>
        <linearGradient id="apron" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FAF7F0" />
          <stop offset="1" stopColor="#D9D1C3" />
        </linearGradient>
      </defs>
      <circle cx="320" cy="245" r="215" fill="url(#glow)" />
      <g strokeLinecap="round" opacity="0.65">
        <path d="M18 250 H88" stroke="#D0FF00" strokeWidth="4" />
        <path d="M36 280 H78" stroke="#FAF7F0" strokeWidth="3" opacity="0.55" />
        <path d="M6 310 H70" stroke="#B7E600" strokeWidth="3" opacity="0.45" />
      </g>
      <ellipse cx="312" cy="376" rx="236" ry="11" fill="#24242A" opacity="0.42" />

      {/* Rear wheel */}
      <g>
        <circle cx="160" cy="324" r="49" fill="#24242A" stroke="#7B66BA" strokeWidth="2.5" />
        <circle cx="160" cy="324" r="31" fill="#5C4C87" />
        <circle cx="160" cy="324" r="23" fill="#3D2E69" />
        <g stroke="#FAF7F0" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
          <path d="M160 324 L160 303" />
          <path d="M160 324 L180 330" />
          <path d="M160 324 L148 341" />
          <path d="M160 324 L140 330" />
          <path d="M160 324 L172 341" />
        </g>
        <circle cx="160" cy="324" r="8" fill="#D0FF00" />
      </g>

      {/* Front wheel */}
      <g>
        <circle cx="466" cy="324" r="49" fill="#24242A" stroke="#7B66BA" strokeWidth="2.5" />
        <circle cx="466" cy="324" r="31" fill="#5C4C87" />
        <circle cx="466" cy="324" r="23" fill="#3D2E69" />
        <g stroke="#FAF7F0" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
          <path d="M466 324 L466 303" />
          <path d="M466 324 L486 330" />
          <path d="M466 324 L454 341" />
          <path d="M466 324 L446 330" />
          <path d="M466 324 L478 341" />
        </g>
        <circle cx="466" cy="324" r="13" fill="none" stroke="#D0FF00" strokeOpacity="0.7" strokeWidth="3" />
        <circle cx="466" cy="324" r="7" fill="#D0FF00" />
      </g>

      {/* Fork */}
      <path d="M446 166 L466 324" stroke="#E4DFD5" strokeWidth="8" strokeLinecap="round" />

      {/* Floorboard */}
      <path d="M280 300 L404 300 C414 300 418 308 414 316 L408 328 C405 334 399 336 392 336 L296 336 C287 336 282 330 282 322 Z" fill="#24242A" />
      <path d="M292 300 L406 300" stroke="#7B66BA" strokeWidth="3" strokeLinecap="round" />

      {/* Rear body */}
      <path d="M74 292 C70 254 102 226 158 224 L266 224 C294 224 308 244 308 270 L308 300 C308 309 302 314 293 314 L90 314 C80 314 74 306 74 292 Z" fill="url(#body)" />
      <path d="M96 282 C150 272 236 270 304 276" stroke="#B7E600" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M206 244 L194 262 L204 262 L198 278 L214 256 L204 256 L210 244 Z" fill="#55428B" />
      <rect x="70" y="252" width="12" height="20" rx="4" fill="#D0FF00" />

      {/* Seat */}
      <path d="M116 226 C116 210 132 200 154 200 L254 200 C274 200 284 212 280 226 Z" fill="#24242A" />
      <path d="M132 206 L262 206" stroke="#7B66BA" strokeWidth="2.5" strokeLinecap="round" />

      {/* Grab rail */}
      <path d="M96 232 C92 214 104 204 118 206" stroke="#E4DFD5" strokeWidth="5" fill="none" strokeLinecap="round" />

      {/* Front apron & fender */}
      <path d="M372 322 C388 262 404 214 426 170 L452 160 C458 204 452 254 436 302 C431 316 420 324 404 324 Z" fill="url(#apron)" />
      <path d="M420 304 C426 280 446 266 468 266 C494 266 512 282 516 300 L502 302 C497 288 484 279 468 279 C451 279 438 290 434 306 Z" fill="#FAF7F0" />

      {/* Handlebar, mirror, headlight */}
      <path d="M398 104 L488 98" stroke="#24242A" strokeWidth="8" strokeLinecap="round" />
      <path d="M396 104 L414 103" stroke="#D0FF00" strokeWidth="10" strokeLinecap="round" />
      <path d="M424 92 L410 62" stroke="#E4DFD5" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="406" cy="56" rx="12" ry="7.5" fill="#5C4C87" stroke="#D0FF00" strokeWidth="2" />
      <path d="M420 98 C420 86 430 80 444 80 L468 82 C480 83 485 92 482 104 L476 142 C473 158 462 168 448 168 L440 168 C428 168 422 158 424 146 Z" fill="url(#apron)" />
      <ellipse cx="465" cy="126" rx="9" ry="13" fill="#D0FF00" />
      <ellipse cx="466" cy="126" rx="4" ry="7" fill="#FFFCF6" />
      <path d="M476 118 L576 92 L576 160 L476 136 Z" fill="#D0FF00" opacity="0.14" />
      <path d="M432 92 L470 94" stroke="#55428B" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
