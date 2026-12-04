// Conceptual material behaviour; quantitative removal remains in the live preview.
export function materialDiagram(material) {
  const alloy=material==='standard',ink=alloy?'#2f43ff':'#e0359a';
  const colony=(x,y,k,i)=>`<g transform="translate(${x} ${y}) scale(${k})"><g class="material-colony" style="--delay:${i*-.3}s" fill="${i%3===0?'#14151c':ink}" stroke="#14151c" stroke-width="1.1">
    ${i%3===0?'<path d="M-8 0V-17q0 -8 6 -8t6 8v6q8 -11 11 -4v15z"/><circle cx="-2" cy="-17" r="2" fill="#f4f2ee"/>':i%3===1?'<path d="M-10 0Q-20 -25 0 -30Q20 -25 10 0Z"/><path d="M0 -25V-3M-7 -21l4 18M7 -21L3 -3" stroke="#f4f2ee" fill="none"/>':'<path d="M0 0v-26m0 15q-16 -2 -14 -17m14 9q14 -1 15 -19m-15 12 -7 -11m7 11 6 -9" stroke="'+ink+'" stroke-width="4" fill="none"/>'}
    </g></g>`;
  const points=alloy?[[40,120,.7],[65,119,1.1],[94,118,.8],[120,119,1.3],[150,119,.85],[178,118,1.1],[206,120,.65]]:[[59,120,.45],[135,120,.6],[195,120,.35]];
  return `<svg class="material-art" viewBox="0 0 250 200" aria-hidden="true">
    <path d="M15 12h220v165H15z" fill="${alloy?'#e6ecf8':'#f9e3f0'}"/>
    <circle cx="${alloy?83:169}" cy="69" r="45" fill="${alloy?'#a9c6f7':'#f6c2dc'}"/>
    <g fill="${ink}" opacity=".55">${Array.from({length:72},(_,i)=>`<circle cx="${24+i%12*18}" cy="${138+Math.floor(i/12)*6}" r=".8"/>`).join('')}</g>
    <path d="M20 133h210l-14 24H34z" fill="#14151c"/>
    <path d="M20 120h210v13H20z" fill="#f4f2ee" stroke="#14151c" stroke-width="1.5"/>
    ${alloy?'<path d="M26 128l8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5 8 5 8 -5" fill="none" stroke="#2f43ff"/>':'<path d="M27 125h196" stroke="#e0359a" stroke-width="3"/><path class="material-glint" d="M174 102v16m-8 -8h16m19 -19v10m-5 -5h10" stroke="#e0359a" stroke-width="2"/>'}
    ${points.map(([x,y,k],i)=>colony(x,y,k,i)).join('')}
    ${alloy?'<path class="material-grow-arrow" d="M204 71V44m-8 8 8 -8 8 8" fill="none" stroke="#2f43ff" stroke-width="2"/>':'<path class="material-glide" d="M58 67q12 -12 26 0m-8 -9 8 9 -10 3" fill="none" stroke="#e0359a" stroke-width="2"/>'}
    <g transform="translate(109 164)" fill="#f4f2ee" stroke="#14151c" stroke-width="1.3"><rect width="30" height="24"/><path d="M6 6h18v12H6zM-5 5H0m-5 7H0m-5 7H0m30 -14h5m-5 7h5m-5 7h5M7 -5V0m8 -5V0m8 -5V0m-16 24v5m8 -5v5m8 -5v5" fill="none"/></g>
    <path class="material-current" d="M26 176h77m42 0h79" stroke="${ink}" stroke-width="3" stroke-dasharray="${alloy?'4 10':'16 4'}" fill="none"/>
    <path d="M15 27V12h15m190 0h15v15" stroke="#14151c" fill="none"/>
  </svg>`;
}
