// Flat spot-colour illustrations, matching the console's printed label artwork.
export function signalArt(kind) {
  const boat = kind === 'spoof';
  const dots = Array.from({length: 55},(_,i)=>`<circle cx="${16+(i%11)*20}" cy="${100+Math.floor(i/11)*8}" r="${.7+Math.floor(i/11)*.25}"/>`).join('');
  return `<svg class="signal-art" viewBox="0 0 240 160" aria-hidden="true">
    <path fill="${boat?'#a9c6f7':'#f6c2dc'}" d="M12 100Q50 55 100 92T228 76V146H12Z"/>
    <circle cx="${boat?177:62}" cy="54" r="34" fill="${boat?'#f6c2dc':'#a9c6f7'}"/>
    <g fill="#2f43ff" opacity=".5">${dots}</g>
    <path d="M12 146H228M12 139v7M228 139v7" fill="none" stroke="#14151c"/>
    <path class="signal-track" d="${boat?'M35 110Q97 133 182 43':'M211 51Q139 28 66 107'}" fill="none" stroke="${boat?'#e0359a':'#2f43ff'}" stroke-width="2" stroke-dasharray="3 5"/>
    <g class="signal-transmitter" fill="#14151c"><path d="M${boat?36:204} 116v-25h4v25z"/><circle cx="${boat?38:206}" cy="88" r="4"/></g>
    <g class="signal-rings" fill="none" stroke="${boat?'#2f43ff':'#e0359a'}" stroke-width="1.5">
      <circle cx="${boat?38:206}" cy="88" r="12"/><circle cx="${boat?38:206}" cy="88" r="21"/>
    </g>
    ${boat?`<g class="signal-vessel" stroke="#14151c" stroke-width="1.4" stroke-linejoin="round">
      <path d="M105 79h69l-12 14h-43z" fill="#2f43ff"/><path d="M126 79V63h25v16" fill="#f4f2ee"/>
      <path d="M138 63V43l22 13h-22" fill="#e0359a"/><path d="M131 69h6m6 0h5"/><path d="M112 98h48" stroke="#2f43ff"/>
      <path d="M177 49l12 -7 -3 13" fill="none" stroke="#e0359a" stroke-width="2"/>
    </g>`:`<g class="signal-school" stroke="#14151c" stroke-width="1.3" stroke-linejoin="round">
      ${[[100,75,1],[145,98,.75],[156,55,.6]].map(([x,y,k],i)=>`<g class="signal-fish" style="--fish-delay:${i*-.35}s" transform="translate(${x} ${y}) scale(${k})"><path d="M-28 0Q-6 -24 23 0Q-6 24 -28 0ZM23 0l16 -12v24z" fill="${i===1?'#e0359a':'#2f43ff'}"/><circle cx="-15" cy="-2" r="2" fill="#f4f2ee"/><path d="M-2 -12l12 -7v12" fill="#a9c6f7"/></g>`).join('')}
    </g>`}
    <path d="M12 24v-9h9M219 15h9v9" fill="none" stroke="#14151c"/>
  </svg>`;
}

export function puzzledArt() {
  return `<div class="human-puzzled" role="status" aria-label="Crew puzzled"><svg viewBox="0 0 180 140" aria-hidden="true">
    <circle cx="84" cy="67" r="48" fill="#a9c6f7"/><path d="M27 122q8 -33 57 -33t57 33" fill="#2f43ff" stroke="#14151c"/>
    <g class="puzzled-head" stroke="#14151c" stroke-width="2" stroke-linecap="round"><path d="M60 51q0 -31 25 -31t25 31v21q-2 26 -25 27T60 72z" fill="#f4f2ee"/><path d="M56 48V30q30 -24 57 0v18z" fill="#e0359a"/><path d="M54 47h62M70 60l10 -3m13 3 10 2M80 83l14 -2" fill="none"/><circle cx="76" cy="67" r="1.5"/><circle cx="98" cy="69" r="1.5"/></g>
    <g class="puzzled-mark"><circle cx="140" cy="35" r="22" fill="#f6c2dc" stroke="#14151c"/><text x="140" y="44" text-anchor="middle" font-size="28" fill="#14151c">?</text></g>
    <text x="84" y="123" text-anchor="middle" fill="#f4f2ee" font-size="17">H</text>
  </svg></div>`;
}
