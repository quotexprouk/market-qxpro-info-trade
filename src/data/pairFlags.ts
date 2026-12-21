export type CurrencyFlagCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'CHF'
  | 'CAD'
  | 'AUD'
  | 'NZD'
  | 'ZAR'
  | 'COP'
  | 'PHP';

function renderSingleFlag(code: CurrencyFlagCode): string {
  switch (code) {
    case 'USD':
      return `
        <rect width="20" height="20" fill="#FFFFFF"/>
        <rect y="0" width="20" height="1.6" fill="#B22234"/>
        <rect y="3.1" width="20" height="1.6" fill="#B22234"/>
        <rect y="6.2" width="20" height="1.6" fill="#B22234"/>
        <rect y="9.3" width="20" height="1.6" fill="#B22234"/>
        <rect y="12.4" width="20" height="1.6" fill="#B22234"/>
        <rect y="15.5" width="20" height="1.6" fill="#B22234"/>
        <rect y="18.5" width="20" height="1.5" fill="#B22234"/>
        <rect width="10.5" height="10.8" fill="#3C3B6E"/>
        <circle cx="2.5" cy="2.6" r="0.6" fill="#FFFFFF"/>
        <circle cx="5.2" cy="2.6" r="0.6" fill="#FFFFFF"/>
        <circle cx="7.9" cy="2.6" r="0.6" fill="#FFFFFF"/>
        <circle cx="3.8" cy="5.2" r="0.6" fill="#FFFFFF"/>
        <circle cx="6.6" cy="5.2" r="0.6" fill="#FFFFFF"/>
        <circle cx="2.5" cy="7.8" r="0.6" fill="#FFFFFF"/>
        <circle cx="5.2" cy="7.8" r="0.6" fill="#FFFFFF"/>
        <circle cx="7.9" cy="7.8" r="0.6" fill="#FFFFFF"/>
      `;
    case 'EUR':
      return `
        <rect width="20" height="20" fill="#003399"/>
        <circle cx="10" cy="4.2" r="0.7" fill="#FFCC00"/>
        <circle cx="12.9" cy="5" r="0.7" fill="#FFCC00"/>
        <circle cx="15" cy="7.1" r="0.7" fill="#FFCC00"/>
        <circle cx="15.8" cy="10" r="0.7" fill="#FFCC00"/>
        <circle cx="15" cy="12.9" r="0.7" fill="#FFCC00"/>
        <circle cx="12.9" cy="15" r="0.7" fill="#FFCC00"/>
        <circle cx="10" cy="15.8" r="0.7" fill="#FFCC00"/>
        <circle cx="7.1" cy="15" r="0.7" fill="#FFCC00"/>
        <circle cx="5" cy="12.9" r="0.7" fill="#FFCC00"/>
        <circle cx="4.2" cy="10" r="0.7" fill="#FFCC00"/>
        <circle cx="5" cy="7.1" r="0.7" fill="#FFCC00"/>
        <circle cx="7.1" cy="5" r="0.7" fill="#FFCC00"/>
      `;
    case 'GBP':
      return `
        <rect width="20" height="20" fill="#012169"/>
        <path d="M0,0 L20,20 M20,0 L0,20" stroke="#FFFFFF" stroke-width="3.6"/>
        <path d="M0,0 L20,20 M20,0 L0,20" stroke="#C8102E" stroke-width="1.8"/>
        <path d="M10,0 V20 M0,10 H20" stroke="#FFFFFF" stroke-width="5.2"/>
        <path d="M10,0 V20 M0,10 H20" stroke="#C8102E" stroke-width="3"/>
      `;
    case 'JPY':
      return `
        <rect width="20" height="20" fill="#FFFFFF"/>
        <circle cx="10" cy="10" r="4.6" fill="#BC002D"/>
      `;
    case 'CHF':
      return `
        <rect width="20" height="20" fill="#D52B1E"/>
        <rect x="8.2" y="4.2" width="3.6" height="11.6" fill="#FFFFFF"/>
        <rect x="4.2" y="8.2" width="11.6" height="3.6" fill="#FFFFFF"/>
      `;
    case 'CAD':
      return `
        <rect width="20" height="20" fill="#FFFFFF"/>
        <rect x="0" width="5" height="20" fill="#D80621"/>
        <rect x="15" width="5" height="20" fill="#D80621"/>
        <path d="M10,4.5 L11.1,7.3 L13.4,6.7 L12.3,9.2 L14.2,10.1 L12,11.6 L12.5,13.1 L10.5,12.6 L10.5,15.5 H9.5 V12.6 L7.5,13.1 L8,11.6 L5.8,10.1 L7.7,9.2 L6.6,6.7 L8.9,7.3 Z" fill="#D80621"/>
      `;
    case 'AUD':
      return `
        <rect width="20" height="20" fill="#00008B"/>
        <path d="M0,0 L10,10 M10,0 L0,10" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M0,0 L10,10 M10,0 L0,10" stroke="#C8102E" stroke-width="1"/>
        <path d="M5,0 V10 M0,5 H10" stroke="#FFFFFF" stroke-width="2.6"/>
        <path d="M5,0 V10 M0,5 H10" stroke="#C8102E" stroke-width="1.5"/>
        <circle cx="5" cy="14.5" r="1.4" fill="#FFFFFF"/>
        <circle cx="14.5" cy="5.5" r="0.9" fill="#FFFFFF"/>
        <circle cx="16.5" cy="9.5" r="0.9" fill="#FFFFFF"/>
        <circle cx="13.5" cy="12" r="0.9" fill="#FFFFFF"/>
        <circle cx="15" cy="15.5" r="1" fill="#FFFFFF"/>
      `;
    case 'NZD':
      return `
        <rect width="20" height="20" fill="#00247D"/>
        <path d="M0,0 L10,10 M10,0 L0,10" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M0,0 L10,10 M10,0 L0,10" stroke="#C8102E" stroke-width="1"/>
        <path d="M5,0 V10 M0,5 H10" stroke="#FFFFFF" stroke-width="2.6"/>
        <path d="M5,0 V10 M0,5 H10" stroke="#C8102E" stroke-width="1.5"/>
        <circle cx="14.5" cy="5.2" r="1.2" fill="#FFFFFF"/>
        <circle cx="14.5" cy="5.2" r="0.7" fill="#CC142B"/>
        <circle cx="17" cy="9.5" r="1.2" fill="#FFFFFF"/>
        <circle cx="17" cy="9.5" r="0.7" fill="#CC142B"/>
        <circle cx="12.5" cy="10.2" r="1.1" fill="#FFFFFF"/>
        <circle cx="12.5" cy="10.2" r="0.65" fill="#CC142B"/>
        <circle cx="14.8" cy="15.2" r="1.3" fill="#FFFFFF"/>
        <circle cx="14.8" cy="15.2" r="0.8" fill="#CC142B"/>
      `;
    case 'ZAR':
      return `
        <rect width="20" height="10" y="0" fill="#E03C31"/>
        <rect width="20" height="10" y="10" fill="#001489"/>
        <path d="M0,0 L10,10 L0,20 Z" fill="#FFFFFF"/>
        <path d="M0,1.6 L8.4,10 L0,18.4 Z" fill="#007749"/>
        <rect x="8" y="8" width="12" height="4" fill="#FFFFFF"/>
        <rect x="7" y="8.6" width="13" height="2.8" fill="#007749"/>
        <path d="M0,3.8 L6.2,10 L0,16.2 Z" fill="#FFB81C"/>
        <path d="M0,5.2 L4.8,10 L0,14.8 Z" fill="#000000"/>
      `;
    case 'COP':
      return `
        <rect width="20" height="10" y="0" fill="#FCD116"/>
        <rect width="20" height="5" y="10" fill="#003893"/>
        <rect width="20" height="5" y="15" fill="#CE1126"/>
      `;
    case 'PHP':
      return `
        <rect width="20" height="10" y="0" fill="#0038A8"/>
        <rect width="20" height="10" y="10" fill="#CE1126"/>
        <polygon points="0,0 10.5,10 0,20" fill="#FFFFFF"/>
        <circle cx="4.2" cy="10" r="2.2" fill="#FCD116"/>
      `;
  }
}

export function createDualFlagIcon(
  base: CurrencyFlagCode,
  quote: CurrencyFlagCode
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 20"><defs><clipPath id="cl"><circle cx="10" cy="10" r="9.4"/></clipPath><clipPath id="cr"><circle cx="22" cy="10" r="9.4"/></clipPath></defs><g clip-path="url(#cl)">${renderSingleFlag(base)}</g><g clip-path="url(#cr)"><g transform="translate(12,0)">${renderSingleFlag(quote)}</g></g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
