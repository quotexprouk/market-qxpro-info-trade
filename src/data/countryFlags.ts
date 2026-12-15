export interface LeaderboardCountryOption {
  name: string;
  code: string;
  icon: string;
}

const svgFlag = (svgBody: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><clipPath id="c"><circle cx="16" cy="16" r="16"/></clipPath></defs><g clip-path="url(#c)">${svgBody}</g></svg>`
  )}`;

export const LEADERBOARD_COUNTRY_OPTIONS: LeaderboardCountryOption[] = [
  { name: 'Bangladesh', code: 'BD', icon: '/assets/icons/more/lb_bd_flag.png' },
  { name: 'India', code: 'IN', icon: '/assets/icons/currencies/cur_inr.png' },
  { name: 'Brazil', code: 'BR', icon: '/assets/icons/currencies/cur_brl.png' },
  { name: 'Indonesia', code: 'ID', icon: '/assets/icons/currencies/cur_idr.png' },
  { name: 'Malaysia', code: 'MY', icon: '/assets/icons/currencies/cur_myr.png' },
  { name: 'UK', code: 'GB', icon: '/assets/icons/currencies/cur_gbp.png' },
  { name: 'USA', code: 'US', icon: '/assets/icons/currencies/cur_usd.png' },
  {
    name: 'Pakistan',
    code: 'PK',
    icon: svgFlag(
      '<rect width="32" height="32" fill="#01411C"/><rect width="8" height="32" fill="#FFFFFF"/><circle cx="20.5" cy="16" r="6.5" fill="#FFFFFF"/><circle cx="22.3" cy="14.7" r="5.3" fill="#01411C"/><polygon points="22.5,11.5 23.2,13.6 25.4,13.6 23.6,14.9 24.3,17 22.5,15.7 20.7,17 21.4,14.9 19.6,13.6 21.8,13.6" fill="#FFFFFF"/>'
    ),
  },
  {
    name: 'Iraq',
    code: 'IQ',
    icon: svgFlag(
      '<rect width="32" height="10.7" y="0" fill="#CE1126"/><rect width="32" height="10.7" y="10.7" fill="#FFFFFF"/><rect width="32" height="10.7" y="21.3" fill="#000000"/><rect x="9" y="14" width="14" height="4" rx="1" fill="#007A3D"/>'
    ),
  },
  {
    name: 'Guatemala',
    code: 'GT',
    icon: svgFlag(
      '<rect width="10.7" height="32" x="0" fill="#4997D0"/><rect width="10.7" height="32" x="10.7" fill="#FFFFFF"/><rect width="10.7" height="32" x="21.3" fill="#4997D0"/><circle cx="16" cy="16" r="3.5" fill="#8C6239"/>'
    ),
  },
  {
    name: 'Turkey',
    code: 'TR',
    icon: svgFlag(
      '<rect width="32" height="32" fill="#E30A17"/><circle cx="13.5" cy="16" r="6.5" fill="#FFFFFF"/><circle cx="15.3" cy="16" r="5.2" fill="#E30A17"/><polygon points="21,13.2 21.7,15.2 23.8,15.2 22.1,16.4 22.7,18.4 21,17.2 19.3,18.4 19.9,16.4 18.2,15.2 20.3,15.2" fill="#FFFFFF"/>'
    ),
  },
  {
    name: 'UAE',
    code: 'AE',
    icon: svgFlag(
      '<rect width="32" height="10.7" y="0" fill="#00732F"/><rect width="32" height="10.7" y="10.7" fill="#FFFFFF"/><rect width="32" height="10.7" y="21.3" fill="#000000"/><rect width="8.5" height="32" x="0" fill="#FF0000"/>'
    ),
  },
  {
    name: 'Vietnam',
    code: 'VN',
    icon: svgFlag(
      '<rect width="32" height="32" fill="#DA251D"/><polygon points="16,7.5 18.2,14.1 25.1,14.1 19.5,18.2 21.6,24.8 16,20.7 10.4,24.8 12.5,18.2 6.9,14.1 13.8,14.1" fill="#FFFF00"/>'
    ),
  },
  {
    name: 'Nigeria',
    code: 'NG',
    icon: svgFlag(
      '<rect width="10.7" height="32" x="0" fill="#008751"/><rect width="10.7" height="32" x="10.7" fill="#FFFFFF"/><rect width="10.7" height="32" x="21.3" fill="#008751"/>'
    ),
  },
];

export function getLeaderboardFlagIcon(country?: string | null): string {
  if (!country) return LEADERBOARD_COUNTRY_OPTIONS[0].icon;
  const lower = country.trim().toLowerCase();
  const matched = LEADERBOARD_COUNTRY_OPTIONS.find(
    (c) => c.name.toLowerCase() === lower || c.code.toLowerCase() === lower
  );
  return matched ? matched.icon : LEADERBOARD_COUNTRY_OPTIONS[0].icon;
}
