// All models share a ground plane at (0, 0) and a 2:1 isometric grid.
function Slab({ width, height, y, red = false }: { width: number; height: number; y: number; red?: boolean }) {
  const w = width, h = height, d = w / 2
  return <g transform={`translate(0 ${y})`} strokeWidth="1.4" strokeLinejoin="round"
    stroke={red ? '#b82742' : '#9faabe'}>
    <path fill={red ? '#d53249' : '#dee3ed'} d={`M-${w} 0l${w} ${d}v${h}l-${w} -${d}Z`}/>
    <path fill={red ? '#ac2138' : '#aebacc'} d={`M${w} 0L0 ${d}v${h}l${w} -${d}Z`}/>
    <path fill={red ? '#ff6973' : '#fff'} d={`M0 -${d}L${w} 0L0 ${d}L-${w} 0Z`}/>
  </g>
}

function Rack({ backend }: { backend: boolean }) {
  return <>
    {[0, 1, 2].map(i => <g key={i} transform={`translate(0 ${-19 - 21 * i})`}>
      <Slab width={42} height={16} y={0} red={backend && i === 2}/>
      <g transform="translate(-38 5) skewY(26.565)">
        <rect width="34" height="9" rx="2" fill="#313b52"/>
        <circle cx="5" cy="4.5" r="1.75" fill={backend ? '#ffc979' : '#7ee6d7'}/>
        <path d="M12 4.5H29" stroke="#9daeca" strokeWidth="1.5"/>
      </g>
      <path d="M20 15v7m4 -9v7m4 -9v7m4 -9v7m4 -9v7" stroke={backend && i === 2 ? '#ffbfc4' : '#7989a5'}/>
    </g>)}
    <g transform="matrix(1 .5 -1 .5 0 -61)" fill="none" stroke={backend ? '#fff' : '#8192ae'} strokeWidth="2">
      {backend ? <path d="M-6 -5l-6 5 6 5M6 -5l6 5 -6 5M3 -8l-6 16"/> : <path d="M-12 -3h24M-12 2h24M-12 7h24"/>}
    </g>
  </>
}

function Database() {
  return <>
    {[-21, -42, -63].map(y => <g key={y} transform={`translate(0 ${y})`} stroke="#91a2bd" strokeWidth="1.4">
      <path d="M-34 0v16a34 17 0 0 0 68 0V0" fill="#e0e7ef"/>
      <path d="M5 15v18q29 -3 29 -17V0" fill="#adbdd3" stroke="none"/>
      <ellipse rx="34" ry="17" fill="#fafcff"/>
      <path d="M-24 18l8 3" stroke="#d53249" strokeWidth="3" strokeLinecap="round"/>
    </g>)}
    <ellipse cy="-63" rx="21" ry="10" fill="#d6deeb"/>
    <ellipse cy="-63" rx="14" ry="6" fill="#bbc7d9"/>
  </>
}

function Device() {
  return <g transform="translate(0 -9)">
    <Slab width={49} y={0} height={4}/>
    <path fill="#263046" stroke="#111c30" strokeWidth="2" strokeLinejoin="round" d="M-49 0v-50L0 -74.5v50Z"/>
    <g transform="translate(-45 -48) skewY(-26.565) scale(.83 .91)">
      <rect width="49" height="47" fill="#f5f7fc"/>
      <rect width="49" height="7" fill="#e64b5a"/>
      <path d="M4 3.5h2m2 0h2m2 0h2" stroke="white" strokeWidth="2"/>
      <rect x="5" y="14" width="38" height="8" rx="3" fill="#fff" stroke="#9bacbf"/>
      <circle cx="10" cy="18" r="2" fill="none" stroke="#c62d46"/>
      <path d="M6 28H39M6 33H33M6 38H36" stroke="#96a5bf" strokeWidth="2"/>
    </g>
    <g transform="matrix(1 -.5 1 .5 0 0)" stroke="#596981" strokeWidth="2.7">
      <path d="M-20 -8h40M-20 -4h40M-20 0h40M-20 4h40"/>
      <rect x="-7" y="9" width="14" height="7" fill="#c0cbdb" strokeWidth="1"/>
    </g>
  </g>
}

function Processor() {
  return <>
    <Slab width={48} height={7} y={-12}/>
    <g transform="matrix(1 .5 -1 .5 0 -15)" stroke="#5b6880" strokeWidth="3">
      {Array.from({ length: 4 }, (_, i) => <path key={i} transform={`rotate(${90 * i})`}
        d="M-16 16v10m6 -10v10m6 -10v10m7 -10v10m6 -10v10m6 -10v10"/>)}
    </g>
    <Slab width={31} height={17} y={-35} red/>
    <g transform="matrix(1 .5 -1 .5 0 -35)" fill="white">
      {[-8, 0, 8].map(x => [-8, 0, 8].map(y => <circle key={x + ':' + y} cx={x} cy={y} r={2.5}/>))}
    </g>
  </>
}

function Hub() {
  return <>
    <Slab width={56} height={9} y={-14}/>
    {[-31, -52, -80].map((y, i) => <Slab key={y} width={48} height={i === 2 ? 24 : 17} y={y} red/>)}
    <g transform="matrix(1 .5 -1 .5 0 -80)" stroke="#fff" fill="#fff">
      <path d="M-12 -12L0 0L12 -12M0 0V14" fill="none" strokeWidth="3"/>
      <circle cx="-12" cy="-12" r="4"/><circle cx="12" cy="-12" r="4"/>
      <circle cy="14" r="4"/><circle r="5"/>
    </g>
    <path d="M-38 -35l14 7" stroke="#ffbebb" strokeWidth="3" strokeLinecap="round"/>
  </>
}

export function Machine({ id }: { id: string }) {
  return <svg viewBox="-78 -114 156 160" aria-hidden="true">
    <Slab width={id === 'coord' ? 70 : 58} height={5} y={0}/>
    {id === 'fe' ? <Device/> : id === 'coord' ? <Hub/> : id === 'embed' ? <Processor/>
      : id === 'appdb' || id === 'laws' ? <Database/> : <Rack backend={id === 'be'}/>}
  </svg>
}
