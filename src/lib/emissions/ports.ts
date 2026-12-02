import { PortRecord } from '../../types/vessel';

/**
 * ISO 3166-1 alpha-2 codes for the European Economic Area (EU27 + Norway + Iceland).
 */
export const EEA_COUNTRY_CODES = new Set<string>([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // EEA EFTA States
  'NO', 'IS',
]);

/**
 * Starter UN/LOCODE Maritime Port Registry (EEA + Global Strategic Non-EEA Ports).
 * Outermost regions (e.g. Canary Islands, Madeira, Réunion, Guadeloupe) are flagged explicitly.
 */
export const PORT_REGISTRY: PortRecord[] = [
  // EEA Ports — Northern & Western Europe
  { un_locode: 'NLRTM', name: 'Rotterdam', country_code: 'NL', is_eea: true },
  { un_locode: 'NLAMS', name: 'Amsterdam', country_code: 'NL', is_eea: true },
  { un_locode: 'BEANR', name: 'Antwerp', country_code: 'BE', is_eea: true },
  { un_locode: 'BEZEE', name: 'Zeebrugge', country_code: 'BE', is_eea: true },
  { un_locode: 'DEHAM', name: 'Hamburg', country_code: 'DE', is_eea: true },
  { un_locode: 'DEBRV', name: 'Bremerhaven', country_code: 'DE', is_eea: true },
  { un_locode: 'FRLEH', name: 'Le Havre', country_code: 'FR', is_eea: true },
  { un_locode: 'FRMRS', name: 'Marseille', country_code: 'FR', is_eea: true },
  { un_locode: 'FRDKK', name: 'Dunkirk', country_code: 'FR', is_eea: true },
  { un_locode: 'IEDUB', name: 'Dublin', country_code: 'IE', is_eea: true },

  // EEA Ports — Mediterranean & Black Sea
  { un_locode: 'ESALG', name: 'Algeciras', country_code: 'ES', is_eea: true },
  { un_locode: 'ESVAL', name: 'Valencia', country_code: 'ES', is_eea: true },
  { un_locode: 'ESBCN', name: 'Barcelona', country_code: 'ES', is_eea: true },
  { un_locode: 'PTLIS', name: 'Lisbon', country_code: 'PT', is_eea: true },
  { un_locode: 'PTSIE', name: 'Sines', country_code: 'PT', is_eea: true },
  { un_locode: 'ITGOA', name: 'Genoa', country_code: 'IT', is_eea: true },
  { un_locode: 'ITTRS', name: 'Trieste', country_code: 'IT', is_eea: true },
  { un_locode: 'ITGIT', name: 'Gioia Tauro', country_code: 'IT', is_eea: true },
  { un_locode: 'MTMLA', name: 'Marsaxlokk', country_code: 'MT', is_eea: true },
  { un_locode: 'GRPIR', name: 'Piraeus', country_code: 'GR', is_eea: true },
  { un_locode: 'GRSKG', name: 'Thessaloniki', country_code: 'GR', is_eea: true },
  { un_locode: 'GRVOL', name: 'Volos', country_code: 'GR', is_eea: true },
  { un_locode: 'CYLMS', name: 'Limassol', country_code: 'CY', is_eea: true },
  { un_locode: 'BGVAR', name: 'Varna', country_code: 'BG', is_eea: true },
  { un_locode: 'BGBOJ', name: 'Burgas', country_code: 'BG', is_eea: true },
  { un_locode: 'ROCND', name: 'Constanta', country_code: 'RO', is_eea: true },
  { un_locode: 'HRRJK', name: 'Rijeka', country_code: 'HR', is_eea: true },
  { un_locode: 'SIKOP', name: 'Koper', country_code: 'SI', is_eea: true },

  // EEA Ports — Nordic & Baltic (incl. Norway & Iceland)
  { un_locode: 'DKCPH', name: 'Copenhagen', country_code: 'DK', is_eea: true },
  { un_locode: 'DKAAR', name: 'Aarhus', country_code: 'DK', is_eea: true },
  { un_locode: 'SEGBG', name: 'Gothenburg', country_code: 'SE', is_eea: true },
  { un_locode: 'NOOSL', name: 'Oslo', country_code: 'NO', is_eea: true },
  { un_locode: 'NOBGO', name: 'Bergen', country_code: 'NO', is_eea: true },
  { un_locode: 'ISREK', name: 'Reykjavik', country_code: 'IS', is_eea: true },
  { un_locode: 'FIHEL', name: 'Helsinki', country_code: 'FI', is_eea: true },
  { un_locode: 'EETLL', name: 'Tallinn', country_code: 'EE', is_eea: true },
  { un_locode: 'LVRIX', name: 'Riga', country_code: 'LV', is_eea: true },
  { un_locode: 'LTKLJ', name: 'Klaipeda', country_code: 'LT', is_eea: true },
  { un_locode: 'PLGDN', name: 'Gdansk', country_code: 'PL', is_eea: true },

  // EEA Outermost Regions (Flagged separately for EU MRV / ETS derogations)
  { un_locode: 'ESLPA', name: 'Las Palmas (Canary Islands)', country_code: 'ES', is_eea: true, is_outermost_region: true },
  { un_locode: 'PTFNC', name: 'Funchal (Madeira)', country_code: 'PT', is_eea: true, is_outermost_region: true },
  { un_locode: 'REPDG', name: 'Port Reunion', country_code: 'FR', is_eea: true, is_outermost_region: true },

  // Non-EEA Global Maritime Hubs
  { un_locode: 'LBBEY', name: 'Beirut', country_code: 'LB', is_eea: false },
  { un_locode: 'GBFXT', name: 'Felixstowe', country_code: 'GB', is_eea: false },
  { un_locode: 'GBLON', name: 'London Gateway', country_code: 'GB', is_eea: false },
  { un_locode: 'TRIST', name: 'Istanbul', country_code: 'TR', is_eea: false },
  { un_locode: 'EGALY', name: 'Alexandria', country_code: 'EG', is_eea: false },
  { un_locode: 'EGPSD', name: 'Port Said', country_code: 'EG', is_eea: false },
  { un_locode: 'EGSUZ', name: 'Suez', country_code: 'EG', is_eea: false },
  { un_locode: 'MATNG', name: 'Tanger Med', country_code: 'MA', is_eea: false },
  { un_locode: 'MZMPM', name: 'Maputo', country_code: 'MZ', is_eea: false },
  { un_locode: 'MZBEW', name: 'Beira', country_code: 'MZ', is_eea: false },
  { un_locode: 'ZADUR', name: 'Durban', country_code: 'ZA', is_eea: false },
  { un_locode: 'AEJEA', name: 'Jebel Ali (Dubai)', country_code: 'AE', is_eea: false },
  { un_locode: 'INBOM', name: 'Mumbai', country_code: 'IN', is_eea: false },
  { un_locode: 'SGSIN', name: 'Singapore', country_code: 'SG', is_eea: false },
  { un_locode: 'CNSHA', name: 'Shanghai', country_code: 'CN', is_eea: false },
  { un_locode: 'CNSHK', name: 'Shekou / Shenzhen', country_code: 'CN', is_eea: false },
  { un_locode: 'JPYOK', name: 'Yokohama', country_code: 'JP', is_eea: false },
  { un_locode: 'PHMNL', name: 'Manila', country_code: 'PH', is_eea: false },
  { un_locode: 'USNYC', name: 'New York / New Jersey', country_code: 'US', is_eea: false },
  { un_locode: 'CAVAN', name: 'Vancouver', country_code: 'CA', is_eea: false },
  { un_locode: 'PABLB', name: 'Balboa (Panama)', country_code: 'PA', is_eea: false },
];

const PORT_MAP = new Map<string, PortRecord>(
  PORT_REGISTRY.map((p) => [p.un_locode.toUpperCase(), p])
);

/**
 * Resolves a UN/LOCODE to a PortRecord. Falls back to deriving EEA status
 * from the 2-letter ISO country prefix if a custom UN/LOCODE is entered.
 */
export function getPortByLocode(locode?: string | null): PortRecord | null {
  if (!locode) return null;
  const normalized = locode.trim().toUpperCase();
  if (!normalized) return null;

  const exact = PORT_MAP.get(normalized);
  if (exact) return exact;

  if (/^[A-Z]{2}[A-Z0-9]{3}$/.test(normalized)) {
    const countryCode = normalized.slice(0, 2);
    return {
      un_locode: normalized,
      name: normalized,
      country_code: countryCode,
      is_eea: EEA_COUNTRY_CODES.has(countryCode),
    };
  }

  return null;
}

export function isEeaPort(locode?: string | null): boolean {
  const port = getPortByLocode(locode);
  return port ? port.is_eea : false;
}

export function getPortDisplayName(locode?: string | null): string {
  if (!locode) return 'At Sea';
  const port = getPortByLocode(locode);
  return port ? `${port.name} (${port.un_locode})` : locode.trim().toUpperCase();
}

export function searchPorts(query: string): PortRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return PORT_REGISTRY;
  return PORT_REGISTRY.filter(
    (p) =>
      p.un_locode.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.country_code.toLowerCase().includes(q)
  );
}
