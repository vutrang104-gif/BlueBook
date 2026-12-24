export interface AdministrativeDivision {
  code: number;
  name: string;
  codename: string;
  division_type: string;
}

const ADMIN_API = 'https://provinces.open-api.vn/api/v2';
const FALLBACK_DATA = 'https://raw.githubusercontent.com/open-admin-data/vietnam-administrative-divisions/refs/heads/main/data/hierarchy.json';

interface FallbackDivision {
  id: string;
  name: { local: string };
  ward?: FallbackDivision[];
}

let fallbackData: Promise<FallbackDivision[]> | null = null;

async function fetchJson<T>(url: string, timeout = 5000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json() as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function getDivisions(path: string) {
  const data = await fetchJson<AdministrativeDivision[] | null>(`${ADMIN_API}${path}`);
  return Array.isArray(data) ? data : [];
}

function getFallbackData() {
  fallbackData ||= fetchJson<{ data: FallbackDivision[] }>(FALLBACK_DATA, 10000).then(result => result.data).catch(error => { fallbackData = null; throw error; });
  return fallbackData;
}

const mapFallback = (division: FallbackDivision): AdministrativeDivision => ({
  code: Number(division.id),
  name: division.name.local,
  codename: division.id,
  division_type: '',
});

export const administrativeApi = {
  provinces: async () => {
    try {
      const provinces = await getDivisions('/p/');
      if (provinces.length) return provinces;
    } catch { /* Fall back to the bundled public hierarchy source below. */ }
    return (await getFallbackData()).map(mapFallback);
  },
  wards: async (provinceCode: number) => {
    try {
      const wards = await getDivisions(`/w/?province=${provinceCode}`);
      if (wards.length) return wards;
    } catch { /* Fall back to the public hierarchy source below. */ }
    const province = (await getFallbackData()).find(item => Number(item.id) === provinceCode);
    return (province?.ward || []).map(mapFallback);
  },
};
