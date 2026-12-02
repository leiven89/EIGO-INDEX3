// モンスターのイラスト（インラインSVG）。外部画像なしで動作する。
const SPRITES = {
  slime: c => `
    <defs><radialGradient id="sg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#b8fff1"/><stop offset=".45" stop-color="${c ?? '#35d0b0'}"/><stop offset="1" stop-color="#0b6b66"/></radialGradient></defs>
    <ellipse cx="100" cy="176" rx="70" ry="10" fill="#000" opacity=".35"/>
    <path d="M30 168 C24 120 58 52 100 48 C142 52 176 120 170 168 Q100 182 30 168Z" fill="url(#sg)" stroke="#063f3c" stroke-width="3"/>
    <ellipse cx="72" cy="80" rx="16" ry="9" fill="#fff" opacity=".55" transform="rotate(-30 72 80)"/>
    <ellipse cx="80" cy="120" rx="9" ry="13" fill="#0b1a2a"/><ellipse cx="122" cy="120" rx="9" ry="13" fill="#0b1a2a"/>
    <circle cx="83" cy="115" r="3.5" fill="#fff"/><circle cx="125" cy="115" r="3.5" fill="#fff"/>
    <path d="M86 145 Q101 156 116 145" stroke="#0b1a2a" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  goblin: c => `
    <ellipse cx="100" cy="182" rx="60" ry="9" fill="#000" opacity=".35"/>
    <path d="M62 120 L50 182 L150 182 L138 120Z" fill="#5a3b26" stroke="#2a1a10" stroke-width="3"/>
    <path d="M66 130 L134 130 L140 160 L60 160Z" fill="#7a5233"/>
    <path d="M20 70 L66 88 L60 104Z" fill="${c ?? '#7cbf4a'}" stroke="#2d4d17" stroke-width="3"/>
    <path d="M180 70 L134 88 L140 104Z" fill="${c ?? '#7cbf4a'}" stroke="#2d4d17" stroke-width="3"/>
    <ellipse cx="100" cy="92" rx="44" ry="42" fill="${c ?? '#7cbf4a'}" stroke="#2d4d17" stroke-width="3"/>
    <path d="M70 78 L92 86" stroke="#2d4d17" stroke-width="5" stroke-linecap="round"/><path d="M130 78 L108 86" stroke="#2d4d17" stroke-width="5" stroke-linecap="round"/>
    <circle cx="82" cy="94" r="7" fill="#ffdf3d"/><circle cx="118" cy="94" r="7" fill="#ffdf3d"/>
    <circle cx="82" cy="95" r="3" fill="#200"/><circle cx="118" cy="95" r="3" fill="#200"/>
    <path d="M78 116 Q100 130 122 116 L122 120 Q100 136 78 120Z" fill="#2a1a10"/>
    <path d="M86 118 L90 126 L94 120Z M106 120 L110 126 L114 118Z" fill="#fff"/>
    <rect x="150" y="96" width="12" height="80" rx="5" fill="#8a6a45" stroke="#3b2814" stroke-width="3" transform="rotate(18 156 136)"/>
    <ellipse cx="166" cy="98" rx="16" ry="20" fill="#9c7a50" stroke="#3b2814" stroke-width="3" transform="rotate(18 166 98)"/>`,
  wolf: c => `
    <ellipse cx="100" cy="184" rx="66" ry="9" fill="#000" opacity=".35"/>
    <path d="M44 52 L62 108 L30 96Z" fill="${c ?? '#6d7891'}" stroke="#1d2233" stroke-width="3"/>
    <path d="M156 52 L138 108 L170 96Z" fill="${c ?? '#6d7891'}" stroke="#1d2233" stroke-width="3"/>
    <path d="M52 60 L60 92 L44 88Z" fill="#d9a7b4"/><path d="M148 60 L140 92 L156 88Z" fill="#d9a7b4"/>
    <path d="M100 60 C140 60 168 92 164 128 C160 156 128 182 100 184 C72 182 40 156 36 128 C32 92 60 60 100 60Z" fill="${c ?? '#6d7891'}" stroke="#1d2233" stroke-width="3"/>
    <path d="M100 116 C122 116 134 140 130 158 C122 176 78 176 70 158 C66 140 78 116 100 116Z" fill="#c9cfdc"/>
    <path d="M66 104 L90 112 L70 116Z" fill="#ffe14d"/><path d="M134 104 L110 112 L130 116Z" fill="#ffe14d"/>
    <ellipse cx="100" cy="136" rx="11" ry="8" fill="#141824"/>
    <path d="M82 158 L88 170 L94 160 M106 160 L112 170 L118 158" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round"/>
    <path d="M60 80 Q70 70 82 76 M140 80 Q130 70 118 76" stroke="#1d2233" stroke-width="3" fill="none"/>`,
  golem: c => `
    <defs><linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c ?? '#8d8aa6'}"/><stop offset="1" stop-color="#3e3b55"/></linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <ellipse cx="100" cy="190" rx="80" ry="8" fill="#000" opacity=".4"/>
    <rect x="12" y="78" width="34" height="76" rx="8" fill="url(#gg)" stroke="#1c1a2b" stroke-width="3"/>
    <rect x="154" y="78" width="34" height="76" rx="8" fill="url(#gg)" stroke="#1c1a2b" stroke-width="3"/>
    <rect x="8" y="148" width="42" height="30" rx="8" fill="#55526e" stroke="#1c1a2b" stroke-width="3"/>
    <rect x="150" y="148" width="42" height="30" rx="8" fill="#55526e" stroke="#1c1a2b" stroke-width="3"/>
    <path d="M46 70 L154 70 L162 170 L38 170Z" fill="url(#gg)" stroke="#1c1a2b" stroke-width="3"/>
    <rect x="66" y="16" width="68" height="56" rx="10" fill="url(#gg)" stroke="#1c1a2b" stroke-width="3"/>
    <rect x="78" y="36" width="16" height="10" fill="#7ef9ff" filter="url(#glow)"/><rect x="106" y="36" width="16" height="10" fill="#7ef9ff" filter="url(#glow)"/>
    <path d="M60 90 L90 100 M140 92 L120 112 M70 150 L96 140" stroke="#2b2940" stroke-width="3"/>
    <g font-family="Georgia,serif" font-weight="bold" fill="#b48cff" filter="url(#glow)" text-anchor="middle">
      <text x="100" y="128" font-size="30">S·V·O</text><text x="100" y="156" font-size="16" opacity=".8">be · do · not · ?</text>
    </g>`,
  shade: c => `
    <defs><radialGradient id="shg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#e8d4ff"/><stop offset=".5" stop-color="${c ?? '#8d5cf6'}"/><stop offset="1" stop-color="#2a124f" stop-opacity=".2"/></radialGradient></defs>
    <path d="M40 180 C40 90 60 30 100 30 C140 30 160 90 160 180 L145 165 L130 182 L115 165 L100 182 L85 165 L70 182 L55 165Z" fill="url(#shg)" opacity=".92"/>
    <ellipse cx="80" cy="92" rx="10" ry="16" fill="#12051f"/><ellipse cx="120" cy="92" rx="10" ry="16" fill="#12051f"/>
    <path d="M84 130 Q100 120 116 130" stroke="#12051f" stroke-width="4" fill="none"/>
    <g fill="#f5e9ff" font-family="Georgia,serif" font-size="22" opacity=".85"><text x="22" y="70">?</text><text x="166" y="96">✗</text><text x="30" y="150">✗</text><text x="160" y="160">?</text></g>`,
};

export function monsterSvg(sprite, tint) {
  const draw = SPRITES[sprite] ?? SPRITES.slime;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${draw(tint)}</svg>`;
}
