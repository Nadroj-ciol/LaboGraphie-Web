/**
 * Motifs décoratifs subtils mêlant géométrie Memphis (grille de points, vagues,
 * anneaux décalés, triangles) et esthétique Elementary Folk (fleurs à 4 pétales,
 * arches festonnées, rameaux stylisés, étoiles losanges) pour habiller les
 * espaces vides autour du formulaire de connexion et d'inscription.
 */
export function AuthOuterMemphisFolk() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 overflow-hidden -z-10"
    >
      {/* Top-left: Folk 4-petal blossom + Memphis dot grid */}
      <svg
        viewBox="0 0 220 220"
        fill="none"
        className="absolute top-20 -left-8 w-44 sm:w-56 text-primary opacity-[0.09] dark:opacity-[0.12]"
      >
        {/* Memphis dot grid */}
        {Array.from({ length: 16 }).map((_, idx) => {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          return (
            <circle
              key={idx}
              cx={24 + col * 18}
              cy={24 + row * 18}
              r="2.6"
              fill="currentColor"
            />
          );
        })}
        {/* Elementary Folk 4-petal flower */}
        <g transform="translate(132 128)" className="text-accent">
          <ellipse cx="0" cy="-24" rx="11" ry="20" fill="currentColor" opacity="0.85" />
          <ellipse cx="0" cy="24" rx="11" ry="20" fill="currentColor" opacity="0.85" />
          <ellipse cx="-24" cy="0" rx="20" ry="11" fill="currentColor" opacity="0.85" />
          <ellipse cx="24" cy="0" rx="20" ry="11" fill="currentColor" opacity="0.85" />
          <circle cx="0" cy="0" r="9" className="text-primary" fill="currentColor" />
        </g>
        {/* Memphis offset ring */}
        <circle cx="176" cy="48" r="18" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 5" />
      </svg>

      {/* Top-right: Memphis squiggle + Folk diamond star & sprig */}
      <svg
        viewBox="0 0 240 240"
        fill="none"
        className="absolute top-24 -right-6 w-48 sm:w-64 text-primary opacity-[0.09] dark:opacity-[0.12]"
      >
        {/* Memphis squiggle */}
        <path
          d="M28 54 C 44 34, 60 34, 76 54 S 108 74, 124 54 S 156 34, 172 54 S 204 74, 220 54"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Elementary Folk 4-point diamond star */}
        <path
          d="M172 110 Q 172 138 200 138 Q 172 138 172 166 Q 172 138 144 138 Q 172 138 172 110 Z"
          className="text-accent"
          fill="currentColor"
        />
        {/* Folk botanical sprig */}
        <path
          d="M92 192 C 102 164, 118 142, 134 118"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <ellipse cx="100" cy="152" rx="11" ry="5" transform="rotate(-38 100 152)" fill="currentColor" />
        <ellipse cx="122" cy="158" rx="11" ry="5" transform="rotate(24 122 158)" fill="currentColor" />
        <ellipse cx="114" cy="128" rx="9" ry="4.5" transform="rotate(-35 114 128)" fill="currentColor" />
      </svg>

      {/* Bottom-left: Elementary Folk scalloped arch + Memphis triangle */}
      <svg
        viewBox="0 0 240 200"
        fill="none"
        className="hidden sm:block absolute bottom-10 -left-4 w-56 text-primary opacity-[0.08] dark:opacity-[0.11]"
      >
        {/* Folk concentric arch */}
        <path
          d="M24 176 A 64 64 0 0 1 152 176"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M46 176 A 42 42 0 0 1 130 176"
          className="text-accent"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <circle cx="88" cy="152" r="7" fill="currentColor" />
        {/* Memphis hollow triangle */}
        <polygon
          points="182,78 214,132 150,132"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>

      {/* Bottom-right: Folk petals + Memphis zig-zag */}
      <svg
        viewBox="0 0 220 200"
        fill="none"
        className="hidden sm:block absolute bottom-8 -right-4 w-52 text-primary opacity-[0.08] dark:opacity-[0.11]"
      >
        {/* Memphis zigzag */}
        <polyline
          points="24,148 44,128 64,148 84,128 104,148 124,128"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Folk twin leaves & berry */}
        <g transform="translate(156 96)">
          <path d="M0 36 C -26 24, -28 -8, 0 -22 C 28 -8, 26 24, 0 36 Z" stroke="currentColor" strokeWidth="2.5" />
          <line x1="0" y1="-16" x2="0" y2="34" stroke="currentColor" strokeWidth="2" />
          <circle cx="0" cy="-32" r="6" className="text-accent" fill="currentColor" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Touches très discrètes dans les coins libres du panneau formulaire Auth.
 */
export function AuthFormCornerFolk() {
  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-3xl">
      {/* Coin haut-droit : petite étoile folk + 3 points Memphis */}
      <svg
        viewBox="0 0 110 110"
        fill="none"
        className="absolute top-3 right-3 w-20 h-20 text-primary opacity-[0.11] dark:opacity-[0.16]"
      >
        <path
          d="M72 18 Q 72 34 88 34 Q 72 34 72 50 Q 72 34 56 34 Q 72 34 72 18 Z"
          className="text-accent"
          fill="currentColor"
        />
        <circle cx="34" cy="24" r="2.5" fill="currentColor" />
        <circle cx="44" cy="34" r="2.5" fill="currentColor" />
        <circle cx="34" cy="44" r="2.5" fill="currentColor" />
        <path
          d="M66 72 C 74 64, 84 64, 92 72"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {/* Coin bas-gauche : arche folk miniature + demi-cercle */}
      <svg
        viewBox="0 0 110 90"
        fill="none"
        className="absolute bottom-2 left-3 w-20 h-16 text-primary opacity-[0.10] dark:opacity-[0.15]"
      >
        <path
          d="M12 76 A 28 28 0 0 1 68 76"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="40" cy="64" r="4" className="text-accent" fill="currentColor" />
        <circle cx="82" cy="54" r="7" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    </div>
  );
}
