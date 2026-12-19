export interface PilotStop {
  plate: string;
  id: string;
  code: string;
  kind: "keep" | "new" | "move";
  name: string;
  subtitle: string;
  description: string;
  imageUrl: string | null;
  /** Photographer and licence: the Creative Commons licences require the credit wherever the photo shows */
  credit: { by: string; licence: string; source: string } | null;
  lat: number;
  lng: number;
  km: number;
  mile: number;
  height: number;
  grid: string;
  protects: string | null;
  toNext: number | null;
  near: { food: number; water: number; toilets: number; shops: number };
  stories: { id: string; title: string; category: string }[];
  look: { icon: string; text: string; months: string }[];
}

/** The page a plate opens. `from=pilot` adds the plate's number and a way back; no `source`, so it never counts as a tap. */
export const pageHref = (s: Pick<PilotStop, "id">) => `/m/${s.id}?from=pilot`;

export function Photo({ stop, sizes }: { stop: PilotStop; sizes?: string }) {
  if (stop.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={stop.imageUrl} alt="" loading="lazy" decoding="async" sizes={sizes} />
    );
  }
  // No photo yet: the plate's colours and the name, never a stock picture of somewhere else
  return (
    <span className="pp-nophoto" aria-hidden="true">
      <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMax slice">
        <path d="M0 62 C22 54 38 58 56 50 S96 38 118 46 S150 52 160 47 V90 H0Z" fill="#d9d2bf" />
        <path d="M0 74 C30 66 52 72 80 64 S130 60 160 66 V90 H0Z" fill="#c9c1aa" />
        <path d="M0 84 C40 78 70 83 100 78 S145 76 160 80" fill="none" stroke="#9a3412" strokeWidth="1.4" strokeDasharray="3 3" />
      </svg>
      <span>{stop.name}</span>
    </span>
  );
}
