export function NinjaCharacter() {
  return (
    <svg
      aria-hidden="true"
      className="ninja-character"
      preserveAspectRatio="xMidYMax meet"
      viewBox="0 0 140 178"
    >
      <defs>
        <linearGradient id="ninja-cloth" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#25394b" />
          <stop offset="1" stopColor="#101925" />
        </linearGradient>
        <linearGradient id="ninja-scarf" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ff755f" />
          <stop offset="1" stopColor="#d94355" />
        </linearGradient>
      </defs>
      <ellipse cx="71" cy="165" fill="#12281d" opacity=".28" rx="43" ry="8" />
      <g className="ninja-sprite__leg ninja-sprite__leg--back">
        <path d="m53 111-13 28 8 13 27-27-2-15Z" fill="#1a2736" />
        <path d="m41 136-9 9q-5 7 3 10l21 3 8-7-17-10Z" fill="#e9b18f" />
        <path d="m34 146 24 7-5 7-23-3q-5-5 4-11Z" fill="#26394a" />
      </g>
      <g className="ninja-sprite__leg ninja-sprite__leg--front">
        <path d="m78 112 7 29-1 14h18l7-21-9-26Z" fill="#172333" />
        <path d="M83 148q10-6 20 0l15 11q5 7-3 9H83q-9-2-7-10Z" fill="#e9b18f" />
        <path d="M77 155h35q9 2 7 9H82q-8-2-5-9Z" fill="#32475a" />
      </g>
      <path d="M43 69q24-18 52-2l14 46q-31 21-72 0l-4-27Z" fill="url(#ninja-cloth)" />
      <path d="m44 83-18 24q-7 8-1 14 7 5 13-2l22-20Zm53-1 18 21q7 8 1 14-8 5-14-3L82 96Z" fill="#22364a" />
      <g className="ninja-sprite__arm ninja-sprite__arm--back">
        <path d="m37 94-16 18 8 9 19-16Z" fill="#e8b18f" />
        <path d="m22 107-10 10q-3 5 3 8l12-6 6-10Z" fill="#30465a" />
      </g>
      <g className="ninja-sprite__arm ninja-sprite__arm--front">
        <path d="m101 87 18 17-8 10-19-15Z" fill="#e8b18f" />
        <path d="m115 100 11 8q5 5 0 9l-13-4-7-9Z" fill="#30465a" />
      </g>
      <path d="M52 72q17 8 38 0l8 13q-28 15-54 0Z" fill="url(#ninja-scarf)" />
      <path d="m88 76 20 4q8 2 5 9l-19 12-10-6 13-8-17-2Z" fill="url(#ninja-scarf)" />
      <path d="M48 42q0-28 26-30 27 3 29 30l-5 29q-17 15-43 0Z" fill="#172333" />
      <path d="M51 47q23-7 47 0l-2 19q-22 9-43 0Z" fill="#e6b08c" />
      <path d="M47 42q6-26 28-29 22 2 29 28-27 8-57 1Z" fill="#24374a" />
      <path d="M48 39q25 8 56 0l-4 11q-23 7-49 0Z" fill="#122031" />
      <path d="m58 53 12 3-10 3Zm21 3 12-3-3 6Z" fill="#162435" />
      <circle cx="65" cy="56" fill="#fff" r="2" />
      <circle cx="86" cy="56" fill="#fff" r="2" />
      <path d="M48 41q-15-7-23 3 13 0 22 6Zm54-1q17-9 25 2-14 1-24 7Z" fill="#314b60" />
      <path d="M46 69q23 10 53 0l-2 8q-28 12-50 0Z" fill="#d84959" />
      <path d="m64 127-8 9m40-10 7 10" fill="none" opacity=".72" stroke="#7ea0b8" strokeLinecap="round" strokeWidth="2" />
    </svg>
  )
}
